package ru.angeliclik.crm.service;

import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.auth.User;
import ru.angeliclik.crm.auth.UserRepository;
import ru.angeliclik.crm.catalog.CatalogService;
import ru.angeliclik.crm.catalog.CatalogService.OfferedService;
import ru.angeliclik.crm.common.ConflictException;
import ru.angeliclik.crm.common.NotFoundException;
import ru.angeliclik.crm.dto.AppointmentRequest;
import ru.angeliclik.crm.dto.MasterAppointmentResponse;
import ru.angeliclik.crm.model.Appointment;
import ru.angeliclik.crm.model.AppointmentStatus;
import ru.angeliclik.crm.model.AppointmentStatusTransitions;
import ru.angeliclik.crm.model.Client;
import ru.angeliclik.crm.model.Master;
import ru.angeliclik.crm.repository.AppointmentRepository;
import ru.angeliclik.crm.repository.ClientRepository;
import ru.angeliclik.crm.repository.MasterRepository;
import ru.angeliclik.crm.salon.SalonContext;
import ru.angeliclik.crm.schedule.ScheduleService;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Service
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final UserRepository userRepository;
    private final ClientRepository clientRepository;
    private final MasterRepository masterRepository;
    private final CatalogService catalogService;
    private final ScheduleService scheduleService;
    private final SalonContext salonContext;
    private final Clock clock;

    public AppointmentService(
            AppointmentRepository appointmentRepository,
            ClientRepository clientRepository,
            MasterRepository masterRepository,
            UserRepository userRepository,
            CatalogService catalogService,
            ScheduleService scheduleService,
            SalonContext salonContext,
            Clock clock
    ) {
        this.appointmentRepository = appointmentRepository;
        this.clientRepository = clientRepository;
        this.masterRepository = masterRepository;
        this.userRepository = userRepository;
        this.catalogService = catalogService;
        this.scheduleService = scheduleService;
        this.salonContext = salonContext;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<Appointment> getAll() {
        return appointmentRepository.findAll();
    }

    @Transactional(readOnly = true)
    public List<MasterAppointmentResponse> getMyAppointments(String email) {
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Пользователь не найден"
                ));

        if (user.getRole() != Role.MASTER) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Доступ разрешён только мастерам"
            );
        }

        if (user.getMaster() == null || user.getMaster().isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "К аккаунту не привязана активная карточка мастера"
            );
        }

        Long masterId = user.getMaster().getId();

        return appointmentRepository.findByMaster_IdOrderByStartTimeAsc(masterId)
                .stream()
                .map(appointment -> new MasterAppointmentResponse(
                        appointment.getId(),
                        appointment.getClient().getFullName(),
                        appointment.getClient().getPhone(),
                        appointment.getServiceName(),
                        appointment.getStartTime(),
                        appointment.getEndTime(),
                        appointment.getStatus().name(),
                        appointment.getNotes()
                ))
                .toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Appointment create(AppointmentRequest request) {
        validateRequest(request);

        Master master = lockMaster(request.getMasterId());

        Appointment appointment = new Appointment();

        applyRequest(appointment, master, request, true);
        appointment.setStatus(AppointmentStatus.SCHEDULED);

        return saveWithConflictMapping(appointment);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Appointment update(Long id, AppointmentRequest request) {
        validateRequest(request);

        Master master = lockMaster(request.getMasterId());

        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Запись не найдена"));

        AppointmentStatus status = appointment.getStatus();

        if (status == AppointmentStatus.COMPLETED
                || status == AppointmentStatus.CANCELED
                || status == AppointmentStatus.NO_SHOW) {
            throw new ConflictException(
                    "Завершённую или отменённую запись нельзя изменить"
            );
        }

        boolean masterChanged = !Objects.equals(
                appointment.getMasterId(),
                request.getMasterId()
        );

        boolean startTimeChanged = !Objects.equals(
                appointment.getStartTime(),
                request.getStartTime()
        );

        applyRequest(
                appointment,
                master,
                request,
                masterChanged || startTimeChanged
        );

        return saveWithConflictMapping(appointment);
    }

    /**
     * Смена статуса записи.
     *
     * Сначала блокируется сама запись, затем мастер.
     * Проверяется принадлежность текущему салону,
     * допустимость перехода и временные ограничения.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Appointment changeStatus(Long id, AppointmentStatus target) {

        // 1. Блокируем запись от параллельного изменения статуса.
        Appointment appointment = appointmentRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new NotFoundException("Запись не найдена"));

        // 2. Блокируем мастера для согласованности с create() и update().
        lockMaster(appointment.getMaster().getId());

        // 3. Проверяем принадлежность клиента, мастера и записи салону.
        Long appointmentSalonId = appointment.getClient().getSalonId();
        Long masterSalonId = appointment.getMaster().getSalonId();
        Long currentSalonId = salonContext.defaultSalonId();

        if (!Objects.equals(appointmentSalonId, masterSalonId)) {
            throw new ConflictException(
                    "Клиент и мастер относятся к разным салонам"
            );
        }

        if (!Objects.equals(appointmentSalonId, currentSalonId)) {
            throw new ConflictException(
                    "Запись принадлежит другому салону"
            );
        }

        // 4. Проверяем допустимость перехода.
        AppointmentStatus current = appointment.getStatus();

        if (!AppointmentStatusTransitions.canTransition(current, target)) {
            throw new ConflictException(
                    "Переход из статуса «" + label(current)
                            + "» в «" + label(target) + "» запрещён"
            );
        }

        // 5. Проверяем временные ограничения.
        LocalDateTime now = LocalDateTime.now(clock);

        try {
            AppointmentStatusTransitions.validateTimeRules(
                    appointment,
                    target,
                    now
            );
        } catch (IllegalStateException exception) {
            throw new ConflictException(exception.getMessage());
        }

        // 6. Сохраняем новый статус.
        appointment.setStatus(target);

        return appointmentRepository.save(appointment);
    }

    private void validateRequest(AppointmentRequest request) {
        if (request.getMasterId() == null || request.getClientId() == null) {
            throw new IllegalArgumentException("Укажите клиента и мастера");
        }

        if (request.getServiceId() == null) {
            throw new IllegalArgumentException("Укажите услугу");
        }

        if (request.getStartTime() == null) {
            throw new IllegalArgumentException("Укажите дату и время записи");
        }

        if (request.getStartTime().getSecond() != 0
                || request.getStartTime().getNano() != 0) {
            throw new IllegalArgumentException(
                    "Время записи указывается с точностью до минуты"
            );
        }
    }

    private Master lockMaster(Long masterId) {
        Master master = masterRepository.findByIdForUpdate(masterId)
                .orElseThrow(() -> new NotFoundException("Мастер не найден"));

        if (master.isDeleted()) {
            throw new NotFoundException("Мастер не найден");
        }

        return master;
    }

    private void applyRequest(
            Appointment appointment,
            Master master,
            AppointmentRequest request,
            boolean enforceTimeRules
    ) {
        Client client = clientRepository.findById(request.getClientId())
                .orElseThrow(() -> new NotFoundException("Клиент не найден"));

        if (client.isDeleted()) {
            throw new NotFoundException("Клиент не найден");
        }

        if (!client.getSalonId().equals(master.getSalonId())) {
            throw new ConflictException(
                    "Клиент и мастер относятся к разным салонам"
            );
        }

        OfferedService offered = catalogService.requireOfferedService(
                master,
                request.getServiceId()
        );

        LocalDateTime startTime = request.getStartTime();

        if (enforceTimeRules) {
            LocalDateTime now = LocalDateTime.now(clock);

            if (!startTime.isAfter(now)) {
                throw new ConflictException(
                        "Нельзя создать запись на прошедшее время"
                );
            }

            int leadMinutes = scheduleService.minBookingLeadMinutes(
                    master.getSalonId()
            );

            if (leadMinutes > 0
                    && !startTime.isAfter(now.plusMinutes(leadMinutes))) {
                throw new ConflictException(
                        "Записаться можно не позднее чем за "
                                + describeLead(leadMinutes)
                                + " до визита"
                );
            }
        }

        LocalDateTime endTime = startTime.plusMinutes(
                offered.durationMinutes()
        );

        scheduleService.assertWithinSchedule(
                master.getId(),
                startTime,
                endTime
        );

        boolean busy = appointment.getId() == null
                ? appointmentRepository
                        .existsByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNot(
                                master.getId(),
                                endTime,
                                startTime,
                                AppointmentStatus.CANCELED
                        )
                : appointmentRepository
                        .existsByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNotAndIdNot(
                                master.getId(),
                                endTime,
                                startTime,
                                AppointmentStatus.CANCELED,
                                appointment.getId()
                        );

        if (busy) {
            throw new ConflictException("Мастер уже занят в это время");
        }

        appointment.setClient(client);
        appointment.setMaster(master);
        appointment.setServiceId(offered.service().getId());
        appointment.setServiceName(offered.service().getName());
        appointment.setPrice(offered.price());
        appointment.setDurationMinutes(offered.durationMinutes());
        appointment.setStartTime(startTime);
        appointment.setEndTime(endTime);
        appointment.setNotes(request.getNotes());
    }

    private static String describeLead(int minutes) {
        int hours = minutes / 60;
        int rest = minutes % 60;

        if (hours == 0) {
            return rest + " мин";
        }

        if (rest == 0) {
            return hours + " ч";
        }

        return hours + " ч " + rest + " мин";
    }

    private static String label(AppointmentStatus status) {
        return switch (status) {
            case SCHEDULED -> "Запланирована";
            case CONFIRMED -> "Подтверждена";
            case COMPLETED -> "Завершена";
            case CANCELED -> "Отменена";
            case NO_SHOW -> "Не пришёл";
        };
    }

    private Appointment saveWithConflictMapping(Appointment appointment) {
        try {
            return appointmentRepository.saveAndFlush(appointment);
        } catch (DataIntegrityViolationException exception) {
            String cause = String.valueOf(
                    exception.getMostSpecificCause().getMessage()
            );

            if (cause.contains("uk_appointments_master_active_slot")) {
                throw new ConflictException("Мастер уже занят в это время");
            }

            throw exception;
        }
    }
}