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
import java.util.Objects;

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
     * Protection against double booking (do not reorder the steps!):
     *  - The master row is locked FIRST (SELECT ... FOR UPDATE), before any other
     *    read. Concurrent bookings (and schedule edits) of the same master wait,
     *    one after another; other masters are not affected.
     *  - Only then are schedule and overlap checked, so they see the booking that
     *    was committed a moment ago.
     *  - READ_COMMITTED: every read sees the latest committed data.
     *  - Last line of defence: the unique index from migration V5.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Appointment create(AppointmentRequest request) {
        validateRequest(request);
        // 1. lock the master - must stay the first database access of the transaction
        Master master = lockMaster(request.getMasterId());
        Appointment appointment = new Appointment();
        // a new appointment always picks a master and a time -> the booking window applies
        applyRequest(appointment, master, request, true);
        appointment.setStatus(AppointmentStatus.SCHEDULED);
        return saveWithConflictMapping(appointment);
    }

    /**
     * Edits an existing appointment (client, master, service, date, time, notes).
     * All creation rules are re-checked; the overlap check ignores this very
     * appointment, so keeping the same time never conflicts with itself.
     * Finished / cancelled / no-show appointments are immutable.
     *
     * The booking window (past time + minimum lead) is re-checked whenever the
     * visit is effectively re-booked: the MASTER changes OR the START TIME moves.
     * Correcting the client, the service or the notes of an appointment that keeps
     * the same master and the same start time stays possible even inside the lead
     * window - that is exactly the "wrong client was picked" case.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Appointment update(Long id, AppointmentRequest request) {
        validateRequest(request);
        // lock the TARGET master first - same ordering rule as in create()
        Master master = lockMaster(request.getMasterId());
        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Запись не найдена"));
        AppointmentStatus status = appointment.getStatus();
        if (status == AppointmentStatus.COMPLETED
                || status == AppointmentStatus.CANCELED
                || status == AppointmentStatus.NO_SHOW) {
            throw new ConflictException("Завершённую или отменённую запись нельзя изменить");
        }
        // read the old values BEFORE applyRequest overwrites them
        boolean masterChanged = !Objects.equals(appointment.getMasterId(), request.getMasterId());
        boolean startTimeChanged = !Objects.equals(appointment.getStartTime(), request.getStartTime());
        applyRequest(appointment, master, request, masterChanged || startTimeChanged);
        return saveWithConflictMapping(appointment);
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
        if (request.getStartTime().getSecond() != 0 || request.getStartTime().getNano() != 0) {
            throw new IllegalArgumentException("Время записи указывается с точностью до минуты");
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

    /**
     * Shared rules for create and update:
     *  2. client exists, not deleted, same salon        404 / 409
     *  3. service exists, active, master performs it    404 / 409
     *  4. the time is in the future and outside the
     *     salon's booking lead - only when the master
     *     or the start time changes                    409
     *  5. inside ONE working interval, not in time off  409
     *  6. no overlap with another active appointment    409
     *
     * Steps 5 and 6 always run: changing the service changes the duration, so the
     * fit and the overlap must be re-validated even when the time stays the same.
     *
     * @param enforceTimeRules true for a new appointment, a different master or a
     *                         moved start time; false when only other fields of an
     *                         existing appointment are being corrected
     */
    private void applyRequest(
            Appointment appointment,
            Master master,
            AppointmentRequest request,
            boolean enforceTimeRules
    ) {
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
        LocalDateTime startTime = request.getStartTime();
        // 4. Booking window. With lead = 0 this is exactly the original rule
        //    "start must be strictly after now", so default behaviour is unchanged.
        //    The comparison matches ScheduleRules.freeSlotStarts, which offers
        //    only starts strictly after now + lead.
        if (enforceTimeRules) {
            LocalDateTime now = LocalDateTime.now(clock);
            if (!startTime.isAfter(now)) {
                throw new ConflictException("Нельзя создать запись на прошедшее время");
            }
            int leadMinutes = scheduleService.minBookingLeadMinutes(master.getSalonId());
            if (leadMinutes > 0 && !startTime.isAfter(now.plusMinutes(leadMinutes))) {
                throw new ConflictException(
                        "Записаться можно не позднее чем за " + describeLead(leadMinutes) + " до визита");
            }
        }
        LocalDateTime endTime = startTime.plusMinutes(offered.durationMinutes());
        // 5.
        scheduleService.assertWithinSchedule(master.getId(), startTime, endTime);
        // 6. overlap (existing.start < newEnd AND existing.end > newStart),
        //    excluding the appointment being edited
        boolean busy = appointment.getId() == null
                ? appointmentRepository
                        .existsByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNot(
                                master.getId(), endTime, startTime, AppointmentStatus.CANCELED)
                : appointmentRepository
                        .existsByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNotAndIdNot(
                                master.getId(), endTime, startTime, AppointmentStatus.CANCELED,
                                appointment.getId());
        if (busy) {
            throw new ConflictException("Мастер уже занят в это время");
        }
        // snapshot: later changes of the catalog never change this appointment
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

    private Appointment saveWithConflictMapping(Appointment appointment) {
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