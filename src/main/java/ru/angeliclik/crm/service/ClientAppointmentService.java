package ru.angeliclik.crm.service;

import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.auth.User;
import ru.angeliclik.crm.auth.UserRepository;
import ru.angeliclik.crm.dto.ClientAppointmentCreateRequest;
import ru.angeliclik.crm.dto.ClientAppointmentResponse;
import ru.angeliclik.crm.dto.ClientAppointmentUpdateRequest;
import ru.angeliclik.crm.dto.AppointmentRequest;
import ru.angeliclik.crm.model.Appointment;
import ru.angeliclik.crm.model.AppointmentStatus;
import ru.angeliclik.crm.model.AppointmentStatusTransitions;
import ru.angeliclik.crm.model.Client;
import ru.angeliclik.crm.model.Master;
import ru.angeliclik.crm.repository.AppointmentRepository;
import ru.angeliclik.crm.repository.MasterRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Клиентский кабинет: работа с записями.
 *
 * Все операции используют resolveClient() для определения текущего клиента
 * из авторизованного пользователя. clientId никогда не принимается из запроса.
 *
 * Порядок блокировок во всех операциях изменения: SELECT snapshot → lockMaster → findByIdForUpdate → save.
 * Это соответствует порядку в AppointmentService.changeStatus() и updateClientAppointment().
 *
 * Анализ конкурентных операций:
 *
 * 1. Deadlock (циклическое ожидание):
 *    - Все клиентские операции блокируют ресурсы в порядке: мастер → запись.
 *    - OWNER/ADMIN операции (AppointmentService.update()) блокируют только мастера,
 *      затем читают запись без блокировки (findById, не findByIdForUpdate).
 *    - Циклических зависимостей нет → классический deadlock невозможен.
 *
 * 2. Гонки с OWNER/ADMIN:
 *    - AppointmentService.update() использует findById() без FOR UPDATE.
 *    - Это значит, что OWNER/ADMIN может изменить запись между snapshot и блокировкой
 *      в клиентском методе.
 *    - Клиентский метод детектирует такие изменения через сравнение со snapshot
 *      и возвращает ConflictException.
 *    - Это корректное поведение — клиент должен повторить операцию с актуальными данными.
 *
 * 3. Гонки между клиентами:
 *    - Два клиента могут одновременно прочитать snapshot одной записи.
 *    - Первый получает блокировку мастера и записи, применяет изменения.
 *    - Второй ждет блокировку, получает её после первого.
 *    - Второй видит, что запись изменилась (сравнение со snapshot), получает ConflictException.
 *    - Это корректное поведение — второй клиент должен повторить операцию.
 *
 * 4. Потеря обновлений:
 *    - При гонке с OWNER/ADMIN клиент получает ConflictException и должен повторить операцию.
 *    - Это не потеря обновлений, а корректный отказ с требованием повторить.
 *    - Если клиент не повторяет операцию — его изменения не применяются, что корректно.
 *
 * Ограничения:
 *    - Единый порядок блокировок исключает классический deadlock.
 *    - Но он не исключает все гонки — только детектирует их через сравнение со snapshot.
 *    - OWNER/ADMIN операции не блокируют запись, поэтому гонки возможны.
 *    - Это приемлемо: клиент получает актуальные данные при повторном запросе.
 */
@Service
public class ClientAppointmentService {

    private final UserRepository userRepository;
    private final AppointmentRepository appointmentRepository;
    private final MasterRepository masterRepository;
    private final AppointmentService appointmentService;
    private final Clock clock;

    public ClientAppointmentService(
            UserRepository userRepository,
            AppointmentRepository appointmentRepository,
            MasterRepository masterRepository,
            AppointmentService appointmentService,
            Clock clock
    ) {
        this.userRepository = userRepository;
        this.appointmentRepository = appointmentRepository;
        this.masterRepository = masterRepository;
        this.appointmentService = appointmentService;
        this.clock = clock;
    }

    /**
     * Определить текущего клиента из авторизованного пользователя.
     */
    private Client resolveClient(Authentication authentication) {
        User user = userRepository.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Пользователь не найден"));

        if (user.getRole() != Role.CLIENT) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Доступ разрешён только клиентам");
        }

        Client client = user.getClient();
        if (client == null || client.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Карточка клиента не привязана или удалена");
        }

        return client;
    }

    /**
     * Получить все записи текущего клиента.
     */
    @Transactional(readOnly = true)
    public List<ClientAppointmentResponse> getAppointments(Authentication authentication) {
        Client client = resolveClient(authentication);
        List<Appointment> appointments = appointmentRepository.findByClient_Id(client.getId());
        return toResponseList(appointments);
    }

    /**
     * Создать новую запись.
     */
    @Transactional
    public ClientAppointmentResponse createAppointment(
            Authentication authentication,
            ClientAppointmentCreateRequest request
    ) {
        Client client = resolveClient(authentication);

        AppointmentRequest appointmentRequest = new AppointmentRequest();
        appointmentRequest.setClientId(client.getId());
        appointmentRequest.setMasterId(request.masterId());
        appointmentRequest.setServiceId(request.serviceId());
        appointmentRequest.setStartTime(request.startTime());
        appointmentRequest.setNotes(request.notes());

        Appointment appointment = appointmentService.create(appointmentRequest);
        return toResponse(appointment);
    }

    /**
     * Перенести запись (изменить услугу/мастера/время).
     */
    @Transactional
    public ClientAppointmentResponse updateAppointment(
            Authentication authentication,
            Long id,
            ClientAppointmentUpdateRequest request
    ) {
        Client client = resolveClient(authentication);

        AppointmentRequest appointmentRequest = new AppointmentRequest();
        appointmentRequest.setClientId(client.getId());
        appointmentRequest.setMasterId(request.masterId());
        appointmentRequest.setServiceId(request.serviceId());
        appointmentRequest.setStartTime(request.startTime());
        appointmentRequest.setNotes(request.notes());

        Appointment appointment = appointmentService.updateClientAppointment(id, client.getId(), appointmentRequest);
        return toResponse(appointment);
    }

    /**
     * Отменить запись.
     *
     * Порядок блокировок: SELECT snapshot → lockMaster → findByIdForUpdate → save.
     * После блокировки записи данные сравниваются с snapshot в ДВУХ отдельных проверках:
     *   1. Проверка snapshot: если запись изменилась между чтением и блокировкой — гонка.
     *   2. Проверка ownership: текущий авторизованный клиент должен быть владельцем.
     *
     * Отмена разрешена только до начала визита (явная проверка, не через validateTimeRules,
     * т.к. для CANCELED там нет ограничений — это нужно для OWNER/ADMIN).
     */
    @Transactional
    public void cancelAppointment(Authentication authentication, Long id) {
        Client client = resolveClient(authentication);

        // 1. Снимок записи БЕЗ блокировки
        Appointment snapshot = appointmentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Запись не найдена"));

        // 2. Заблокировать мастера (порядок: мастер → запись)
        Master master = lockMaster(snapshot.getMasterId());

        // 3. Заблокировать запись
        Appointment appointment = appointmentRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Запись не найдена"));

        // 4. Проверка snapshot: сравниваем заблокированную запись с первоначальным снимком.
        // Если что-то изменилось между чтением и блокировкой — это гонка.
        if (!appointment.getMasterId().equals(snapshot.getMasterId())
                || !appointment.getServiceId().equals(snapshot.getServiceId())
                || !appointment.getStartTime().equals(snapshot.getStartTime())
                || !appointment.getClient().getId().equals(snapshot.getClient().getId())
                || appointment.getStatus() != snapshot.getStatus()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Запись была изменена другим пользователем. Повторите операцию.");
        }

        // 5. Проверка ownership: текущий авторизованный клиент должен быть владельцем.
        // Эта проверка отделена от проверки snapshot для ясности.
        if (!appointment.getClient().getId().equals(client.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Запись не принадлежит текущему клиенту");
        }

        // 6. Проверить допустимость отмены (через AppointmentStatusTransitions)
        if (!AppointmentStatusTransitions.canTransition(appointment.getStatus(), AppointmentStatus.CANCELED)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Нельзя отменить эту запись");
        }

        // 7. Проверить время (нельзя после начала визита).
        // Явная проверка, не через validateTimeRules (там для CANCELED нет ограничений,
        // т.к. OWNER/ADMIN могут отменять в любой момент).
        LocalDateTime now = LocalDateTime.now(clock);
        if (!appointment.getStartTime().isAfter(now)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Нельзя отменить запись после начала визита");
        }

        // 8. Отменить
        appointment.setStatus(AppointmentStatus.CANCELED);
        appointmentRepository.save(appointment);
    }

    /**
     * Преобразовать одну запись в DTO.
     */
    private ClientAppointmentResponse toResponse(Appointment appointment) {
        Master master = masterRepository.findById(appointment.getMasterId())
                .orElse(null);

        return new ClientAppointmentResponse(
                appointment.getId(),
                appointment.getServiceName(),
                appointment.getMasterId(),
                master != null ? master.getFullName() : null,
                master != null ? master.getPhotoUrl() : null,
                appointment.getStartTime(),
                appointment.getEndTime(),
                appointment.getPrice(),
                appointment.getDurationMinutes(),
                appointment.getStatus().name(),
                appointment.getNotes()
        );
    }

    /**
     * Преобразовать список записей в DTO без N+1 запросов.
     */
    private List<ClientAppointmentResponse> toResponseList(List<Appointment> appointments) {
        if (appointments.isEmpty()) {
            return List.of();
        }

        // Собрать все masterId
        Set<Long> masterIds = appointments.stream()
                .map(Appointment::getMasterId)
                .collect(Collectors.toSet());

        // Загрузить всех мастеров одним запросом
        Map<Long, Master> masters = masterRepository.findAllById(masterIds).stream()
                .collect(Collectors.toMap(Master::getId, Function.identity()));

        return appointments.stream()
                .map(appointment -> {
                    Master master = masters.get(appointment.getMasterId());
                    return new ClientAppointmentResponse(
                            appointment.getId(),
                            appointment.getServiceName(),
                            appointment.getMasterId(),
                            master != null ? master.getFullName() : null,
                            master != null ? master.getPhotoUrl() : null,
                            appointment.getStartTime(),
                            appointment.getEndTime(),
                            appointment.getPrice(),
                            appointment.getDurationMinutes(),
                            appointment.getStatus().name(),
                            appointment.getNotes()
                    );
                })
                .sorted(Comparator.comparing(ClientAppointmentResponse::startTime))
                .toList();
    }

    /**
     * Заблокировать мастера (вспомогательный метод).
     */
    private Master lockMaster(Long masterId) {
        Master master = masterRepository.findByIdForUpdate(masterId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Мастер не найден"));
        if (master.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Мастер не найден");
        }
        return master;
    }
}