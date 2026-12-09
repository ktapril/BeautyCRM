package ru.angeliclik.crm.service;

import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.catalog.CatalogService;
import ru.angeliclik.crm.catalog.CatalogService.OfferedService;
import ru.angeliclik.crm.common.ConflictException;
import ru.angeliclik.crm.common.NotFoundException;
import ru.angeliclik.crm.dto.AppointmentRequest;
import ru.angeliclik.crm.schedule.ScheduleService;
import ru.angeliclik.crm.model.AppointmentStatus;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Isolation;
import ru.angeliclik.crm.auth.User;
import ru.angeliclik.crm.auth.UserRepository;
import ru.angeliclik.crm.dto.MasterAppointmentResponse;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import ru.angeliclik.crm.model.Appointment;
import ru.angeliclik.crm.model.Client;
import ru.angeliclik.crm.model.Master;
import ru.angeliclik.crm.repository.AppointmentRepository;
import ru.angeliclik.crm.repository.ClientRepository;
import ru.angeliclik.crm.repository.MasterRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final UserRepository userRepository;
    private final ClientRepository clientRepository;
    private final MasterRepository masterRepository;
    private final CatalogService catalogService;
    private final ScheduleService scheduleService;
    private final Clock clock;

    public AppointmentService(
            AppointmentRepository appointmentRepository,
            ClientRepository clientRepository,
            MasterRepository masterRepository,
            UserRepository userRepository,
            CatalogService catalogService,
            ScheduleService scheduleService,
            Clock clock
    ) {
        this.appointmentRepository = appointmentRepository;
        this.clientRepository = clientRepository;
        this.masterRepository = masterRepository;
        this.userRepository = userRepository;
        this.catalogService = catalogService;
        this.scheduleService = scheduleService;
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

    /**
     * Creates an appointment. The backend checks everything itself; nothing is
     * trusted just because the frontend only offered "free slots".
     *
     *  1. master exists (and is locked)          404
     *  2. client exists                          404
     *  3. service exists, is active, the master performs it     404 / 409
     *  4. the time is in the future              409
     *  5. the master works at that time: inside ONE working interval, not on a
     *     day off, not in time off               409
     *  6. no overlap with another appointment    409
     *
     * Protection against double booking (do not reorder the steps!):
     *  - The master row is locked FIRST (SELECT ... FOR UPDATE), before any other
     *    read. Concurrent bookings (and schedule edits) of the same master wait,
     *    one after another; other masters are not affected.
     *  - Only then are schedule and overlap checked, so they see the booking that
     *    was committed a moment ago.
     *  - READ_COMMITTED: every read sees the latest committed data (with MySQL's
     *    default REPEATABLE READ an earlier read could use an old snapshot).
     *  - Last line of defence: a unique index in the database (migration V5)
     *    rejects two active appointments of a master with the same start.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Appointment create(AppointmentRequest request) {
        if (request.getMasterId() == null || request.getClientId() == null) {
            throw new IllegalArgumentException("Укажите клиента и мастера");
        }
        if (request.getServiceId() == null) {
            throw new IllegalArgumentException("Укажите услугу");
        }
        if (request.getStartTime() == null) {
            throw new IllegalArgumentException("Укажите дату и время записи");
        }
        if (request.getStartTime().getSecond() != 0 || request.getStartTime().getNano() != 0) {
            throw new IllegalArgumentException("Время записи указывается с точностью до минуты");
        }

        // 1. lock the master - must stay the first database access of the transaction
        Master master = masterRepository.findByIdForUpdate(request.getMasterId())
                .orElseThrow(() -> new NotFoundException("Мастер не найден"));

        // 2.
        Client client = clientRepository.findById(request.getClientId())
                .orElseThrow(() -> new NotFoundException("Клиент не найден"));

        if (client.isDeleted()) {
            throw new NotFoundException("Клиент не найден");
        }

        if (!client.getSalonId().equals(master.getSalonId())) {
            throw new ConflictException("Клиент и мастер относятся к разным салонам");
        }

        // 3.
        OfferedService offered = catalogService.requireOfferedService(master, request.getServiceId());

        // 4.
        LocalDateTime startTime = request.getStartTime();

        if (!startTime.isAfter(LocalDateTime.now(clock))) {
            throw new ConflictException("Нельзя создать запись на прошедшее время");
        }

        LocalDateTime endTime = startTime.plusMinutes(offered.durationMinutes());

        // 5.
        scheduleService.assertWithinSchedule(master.getId(), startTime, endTime);

        // 6. overlap (existing.start < newEnd AND existing.end > newStart)
        boolean busy = appointmentRepository
                .existsByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNot(
                        master.getId(), endTime, startTime, AppointmentStatus.CANCELED);

        if (busy) {
            throw new ConflictException("Мастер уже занят в это время");
        }

        // snapshot: later changes of the catalog never change this appointment
        Appointment appointment = new Appointment();
        appointment.setClient(client);
        appointment.setMaster(master);
        appointment.setServiceId(offered.service().getId());
        appointment.setServiceName(offered.service().getName());
        appointment.setPrice(offered.price());
        appointment.setDurationMinutes(offered.durationMinutes());
        appointment.setStartTime(startTime);
        appointment.setEndTime(endTime);
        appointment.setStatus(AppointmentStatus.SCHEDULED);
        appointment.setNotes(request.getNotes());

        try {
            // flush now so that the unique index fails inside this method
            return appointmentRepository.saveAndFlush(appointment);
        } catch (DataIntegrityViolationException exception) {
            String cause = String.valueOf(exception.getMostSpecificCause().getMessage());

            if (cause.contains("uk_appointments_master_active_slot")) {
                throw new ConflictException("Мастер уже занят в это время");
            }

            throw exception;
        }
    }
}
