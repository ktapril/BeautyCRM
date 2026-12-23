package ru.angeliclik.crm.schedule;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import ru.angeliclik.crm.catalog.CatalogService;
import ru.angeliclik.crm.catalog.CatalogService.OfferedService;
import ru.angeliclik.crm.common.ConflictException;
import ru.angeliclik.crm.common.NotFoundException;
import ru.angeliclik.crm.model.Appointment;
import ru.angeliclik.crm.model.AppointmentStatus;
import ru.angeliclik.crm.model.Master;
import ru.angeliclik.crm.repository.AppointmentRepository;
import ru.angeliclik.crm.repository.MasterRepository;
import ru.angeliclik.crm.salon.Salon;
import ru.angeliclik.crm.salon.SalonRepository;
import ru.angeliclik.crm.schedule.ScheduleRules.DayInterval;
import ru.angeliclik.crm.schedule.ScheduleRules.Interval;
import ru.angeliclik.crm.schedule.dto.AvailabilityResponse;
import ru.angeliclik.crm.schedule.dto.ScheduleResponse;
import ru.angeliclik.crm.schedule.dto.SlotResponse;
import ru.angeliclik.crm.schedule.dto.TimeOffRequest;
import ru.angeliclik.crm.schedule.dto.TimeOffResponse;
import ru.angeliclik.crm.schedule.dto.WorkingHoursRequest;
import ru.angeliclik.crm.schedule.dto.WorkingHoursResponse;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Master schedule: weekly working intervals + time off, free slots, and the
 * schedule check used when an appointment is created.
 *
 * The arithmetic lives in {@link ScheduleRules}; this class loads data and
 * turns rule violations into HTTP-friendly exceptions.
 *
 * Every method that CHANGES a schedule locks the master row first - the same
 * lock that booking takes - so a schedule edit and a booking of the same master
 * never run at the same time.
 */
@Service
public class ScheduleService {

    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm");
    private static final int DEFAULT_STEP_MINUTES = 30;

    private final MasterRepository masterRepository;
    private final WorkingHoursRepository workingHoursRepository;
    private final TimeOffRepository timeOffRepository;
    private final AppointmentRepository appointmentRepository;
    private final CatalogService catalogService;
    private final SalonRepository salonRepository;
    private final Clock clock;

    public ScheduleService(
            MasterRepository masterRepository,
            WorkingHoursRepository workingHoursRepository,
            TimeOffRepository timeOffRepository,
            AppointmentRepository appointmentRepository,
            CatalogService catalogService,
            SalonRepository salonRepository,
            Clock clock
    ) {
        this.masterRepository = masterRepository;
        this.workingHoursRepository = workingHoursRepository;
        this.timeOffRepository = timeOffRepository;
        this.appointmentRepository = appointmentRepository;
        this.catalogService = catalogService;
        this.salonRepository = salonRepository;
        this.clock = clock;
    }

    // ----------------------------------------------------------------- read

    /** Weekly template plus current and future time off (those ending after {@code from}). */
    @Transactional(readOnly = true)
    public ScheduleResponse getSchedule(Long masterId, LocalDate from) {
        requireMaster(masterId);
        List<WorkingHoursResponse> hours = workingHoursRepository
                .findByMasterIdOrderByWeekdayAscStartTimeAsc(masterId)
                .stream().map(WorkingHoursResponse::of).toList();
        List<TimeOffResponse> timeOff = timeOffRepository
                .findByMasterIdAndEndAtGreaterThanOrderByStartAtAsc(masterId, from.atStartOfDay())
                .stream().map(TimeOffResponse::of).toList();
        return new ScheduleResponse(masterId, hours, timeOff);
    }

    /**
     * Salon setting: how long before a visit a NEW start time may be chosen.
     * Read by appointment creation / rescheduling so the offered grid and the
     * validation can never disagree.
     */
    @Transactional(readOnly = true)
    public int minBookingLeadMinutes(Long salonId) {
        if (salonId == null) {
            return 0;
        }
        return salonRepository.findById(salonId)
                .map(Salon::getMinBookingLeadMinutes)
                .orElse(0);
    }

    /**
     * Free start times for one master, one service and one date.
     * Duration is the master's effective duration of the service; the step is the
     * salon's slot step. The grid is shifted by the salon's booking lead, so
     * everything offered here is also accepted by the appointment checks.
     */
    @Transactional(readOnly = true)
    public AvailabilityResponse availability(Long masterId, Long serviceId, LocalDate date) {
        Master master = requireMaster(masterId);
        OfferedService offered = catalogService.requireOfferedService(master, serviceId);

        // one read for both salon-level booking parameters
        Salon salon = salonRepository.findById(master.getSalonId()).orElse(null);
        int step = salon != null ? salon.getSlotStepMinutes() : DEFAULT_STEP_MINUTES;
        int leadMinutes = salon != null ? salon.getMinBookingLeadMinutes() : 0;

        LocalDateTime dayStart = date.atStartOfDay();
        LocalDateTime dayEnd = date.plusDays(1).atStartOfDay();

        List<DayInterval> working = toDayIntervals(workingHoursRepository
                .findByMasterIdAndWeekdayOrderByStartTimeAsc(masterId, date.getDayOfWeek().getValue()));

        List<Interval> busy = new ArrayList<>();
        timeOffRepository
                .findByMasterIdAndStartAtLessThanAndEndAtGreaterThanOrderByStartAtAsc(masterId, dayEnd, dayStart)
                .forEach(off -> busy.add(new Interval(off.getStartAt(), off.getEndAt())));
        appointmentRepository
                .findByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNot(
                        masterId, dayEnd, dayStart, AppointmentStatus.CANCELED)
                .forEach(appointment -> busy.add(new Interval(appointment.getStartTime(), appointment.getEndTime())));

        // "now" for the grid includes the booking lead: a start must be strictly
        // after now + lead, exactly as AppointmentService requires.
        LocalDateTime earliest = LocalDateTime.now(clock).plusMinutes(leadMinutes);

        List<SlotResponse> slots = ScheduleRules
                .freeSlotStarts(date, working, busy, offered.durationMinutes(), step, earliest)
                .stream()
                .map(start -> new SlotResponse(
                        start.format(HHMM),
                        start.plusMinutes(offered.durationMinutes()).format(HHMM)))
                .toList();

        return new AvailabilityResponse(masterId, serviceId, date, offered.durationMinutes(), step, slots);
    }

    // ------------------------------------------------------ booking check

    /**
     * Called by appointment creation: the whole period must lie inside one working
     * interval of that day and must not touch a time-off period.
     * (Overlap with other appointments is checked by the caller.)
     */
    @Transactional(readOnly = true)
    public void assertWithinSchedule(Long masterId, LocalDateTime start, LocalDateTime end) {
        LocalDate date = start.toLocalDate();
        List<WorkingHours> rows = workingHoursRepository
                .findByMasterIdAndWeekdayOrderByStartTimeAsc(masterId, date.getDayOfWeek().getValue());
        if (rows.isEmpty()) {
            throw new ConflictException("Мастер не работает в этот день");
        }
        List<DayInterval> working = toDayIntervals(rows);
        if (!ScheduleRules.fitsWorkingTime(new Interval(start, end), working)) {
            throw new ConflictException(
                    "Время записи выходит за рабочее время мастера (" + describe(working) + ")");
        }
        List<TimeOff> overlapping = timeOffRepository
                .findByMasterIdAndStartAtLessThanAndEndAtGreaterThanOrderByStartAtAsc(masterId, end, start);
        if (!overlapping.isEmpty()) {
            throw new ConflictException(
                    "У мастера в это время нерабочий период (" + label(overlapping.get(0).getType()) + ")");
        }
    }

    // -------------------------------------------------------- working hours

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public WorkingHoursResponse addWorkingHours(Long masterId, WorkingHoursRequest request) {
        lockMaster(masterId);   // must stay the first database access
        DayInterval interval = toInterval(request.startTime(), request.endTime());
        List<WorkingHours> all = workingHoursRepository.findByMasterIdOrderByWeekdayAscStartTimeAsc(masterId);
        assertNoOverlap(all, request.weekday(), interval, null);

        WorkingHours row = new WorkingHours();
        row.setMasterId(masterId);
        row.setWeekday(request.weekday());
        row.setStartTime(interval.from());
        row.setEndTime(interval.to());

        List<WorkingHours> after = new ArrayList<>(all);
        after.add(row);
        List<Interval> timeOff = asIntervals(upcomingTimeOff(masterId));
        assertNoBrokenAppointments(masterId, weekly(all), timeOff, weekly(after), timeOff);

        return WorkingHoursResponse.of(workingHoursRepository.save(row));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public WorkingHoursResponse updateWorkingHours(Long masterId, Long id, WorkingHoursRequest request) {
        lockMaster(masterId);
        WorkingHours row = workingHoursRepository.findByIdAndMasterId(id, masterId)
                .orElseThrow(() -> new NotFoundException("Рабочий интервал не найден"));
        DayInterval interval = toInterval(request.startTime(), request.endTime());
        List<WorkingHours> all = workingHoursRepository.findByMasterIdOrderByWeekdayAscStartTimeAsc(masterId);
        assertNoOverlap(all, request.weekday(), interval, id);

        List<WorkingHours> after = new ArrayList<>();
        for (WorkingHours existing : all) {
            if (!existing.getId().equals(id)) {
                after.add(existing);
            }
        }
        WorkingHours changed = new WorkingHours();
        changed.setMasterId(masterId);
        changed.setWeekday(request.weekday());
        changed.setStartTime(interval.from());
        changed.setEndTime(interval.to());
        after.add(changed);

        // the guard runs BEFORE the managed entity is modified, so "before" is really the old state
        List<Interval> timeOff = asIntervals(upcomingTimeOff(masterId));
        assertNoBrokenAppointments(masterId, weekly(all), timeOff, weekly(after), timeOff);

        row.setWeekday(request.weekday());
        row.setStartTime(interval.from());
        row.setEndTime(interval.to());
        return WorkingHoursResponse.of(workingHoursRepository.save(row));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void deleteWorkingHours(Long masterId, Long id) {
        lockMaster(masterId);
        WorkingHours row = workingHoursRepository.findByIdAndMasterId(id, masterId)
                .orElseThrow(() -> new NotFoundException("Рабочий интервал не найден"));
        List<WorkingHours> all = workingHoursRepository.findByMasterIdOrderByWeekdayAscStartTimeAsc(masterId);
        List<WorkingHours> after = new ArrayList<>(all);
        after.removeIf(existing -> existing.getId().equals(id));
        List<Interval> timeOff = asIntervals(upcomingTimeOff(masterId));
        assertNoBrokenAppointments(masterId, weekly(all), timeOff, weekly(after), timeOff);
        workingHoursRepository.delete(row);
    }

    // -------------------------------------------------------------- time off

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public TimeOffResponse addTimeOff(Long masterId, TimeOffRequest request) {
        lockMaster(masterId);
        validateTimeOff(request);
        assertTimeOffAllowed(masterId, request, null);
        TimeOff row = new TimeOff();
        row.setMasterId(masterId);
        applyTimeOff(row, request);
        return TimeOffResponse.of(timeOffRepository.save(row));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public TimeOffResponse updateTimeOff(Long masterId, Long id, TimeOffRequest request) {
        lockMaster(masterId);
        TimeOff row = timeOffRepository.findByIdAndMasterId(id, masterId)
                .orElseThrow(() -> new NotFoundException("Нерабочий период не найден"));
        validateTimeOff(request);
        // all checks use values only; the managed entity is changed last
        assertTimeOffAllowed(masterId, request, id);
        applyTimeOff(row, request);
        return TimeOffResponse.of(timeOffRepository.save(row));
    }

    /** Removing time off only widens availability, so nothing can break. */
    @Transactional
    public void deleteTimeOff(Long masterId, Long id) {
        requireMaster(masterId);
        TimeOff row = timeOffRepository.findByIdAndMasterId(id, masterId)
                .orElseThrow(() -> new NotFoundException("Нерабочий период не найден"));
        timeOffRepository.delete(row);
    }

    // -------------------------------------------------------------- helpers

    private Master requireMaster(Long masterId) {
        return masterRepository.findByIdAndDeletedFalse(masterId)
                .orElseThrow(() -> new NotFoundException("Мастер не найден"));
    }

    private Master lockMaster(Long masterId) {
        return masterRepository.findByIdForUpdate(masterId)
                .orElseThrow(() -> new NotFoundException("Мастер не найден"));
    }

    private static DayInterval toInterval(LocalTime from, LocalTime to) {
        requireMinutePrecision(from);
        requireMinutePrecision(to);
        if (!to.isAfter(from)) {
            throw new IllegalArgumentException("Время окончания должно быть позже времени начала");
        }
        return new DayInterval(from, to);
    }

    private static void requireMinutePrecision(LocalTime time) {
        if (time.getSecond() != 0 || time.getNano() != 0) {
            throw new IllegalArgumentException("Время указывается с точностью до минуты");
        }
    }

    private static void requireMinutePrecision(LocalDateTime time) {
        if (time.getSecond() != 0 || time.getNano() != 0) {
            throw new IllegalArgumentException("Время указывается с точностью до минуты");
        }
    }

    private static List<DayInterval> toDayIntervals(List<WorkingHours> rows) {
        return rows.stream().map(row -> new DayInterval(row.getStartTime(), row.getEndTime())).toList();
    }

    private static Map<Integer, List<DayInterval>> weekly(List<WorkingHours> rows) {
        Map<Integer, List<DayInterval>> result = new HashMap<>();
        for (WorkingHours row : rows) {
            result.computeIfAbsent(row.getWeekday(), key -> new ArrayList<>())
                    .add(new DayInterval(row.getStartTime(), row.getEndTime()));
        }
        return result;
    }

    private List<TimeOff> upcomingTimeOff(Long masterId) {
        return timeOffRepository.findByMasterIdAndEndAtGreaterThanOrderByStartAtAsc(
                masterId, LocalDateTime.now(clock));
    }

    private static List<Interval> asIntervals(List<TimeOff> rows) {
        return rows.stream().map(row -> new Interval(row.getStartAt(), row.getEndAt())).toList();
    }

    /** Two working intervals of one weekday must not overlap (touching is fine). */
    private static void assertNoOverlap(List<WorkingHours> all, int weekday, DayInterval candidate, Long ignoreId) {
        for (WorkingHours existing : all) {
            if (existing.getWeekday() != weekday || existing.getId() != null && existing.getId().equals(ignoreId)) {
                continue;
            }
            DayInterval other = new DayInterval(existing.getStartTime(), existing.getEndTime());
            if (candidate.overlaps(other)) {
                throw new ConflictException("Интервал пересекается с уже существующим: "
                        + other.from().format(HHMM) + "–" + other.to().format(HHMM));
            }
        }
    }

    private static void validateTimeOff(TimeOffRequest request) {
        requireMinutePrecision(request.startAt());
        requireMinutePrecision(request.endAt());
        if (!request.endAt().isAfter(request.startAt())) {
            throw new IllegalArgumentException("Окончание должно быть позже начала");
        }
    }

    private static void applyTimeOff(TimeOff row, TimeOffRequest request) {
        row.setStartAt(request.startAt());
        row.setEndAt(request.endAt());
        row.setType(request.type());
        row.setReason(request.reason() == null || request.reason().isBlank() ? null : request.reason().trim());
    }

    /** No overlap with other time off of the master; no existing appointment pushed out of the schedule. */
    private void assertTimeOffAllowed(Long masterId, TimeOffRequest request, Long ignoreId) {
        for (TimeOff other : timeOffRepository
                .findByMasterIdAndStartAtLessThanAndEndAtGreaterThanOrderByStartAtAsc(
                        masterId, request.endAt(), request.startAt())) {
            if (!other.getId().equals(ignoreId)) {
                throw new ConflictException("Период пересекается с уже существующим нерабочим периодом: "
                        + other.getStartAt().format(DATE_TIME) + " – " + other.getEndAt().format(DATE_TIME));
            }
        }
        Map<Integer, List<DayInterval>> weekly =
                weekly(workingHoursRepository.findByMasterIdOrderByWeekdayAscStartTimeAsc(masterId));
        List<Interval> before = new ArrayList<>();
        List<Interval> after = new ArrayList<>();
        for (TimeOff existing : upcomingTimeOff(masterId)) {
            Interval interval = new Interval(existing.getStartAt(), existing.getEndAt());
            before.add(interval);
            if (!existing.getId().equals(ignoreId)) {
                after.add(interval);
            }
        }
        after.add(new Interval(request.startAt(), request.endAt()));
        assertNoBrokenAppointments(masterId, weekly, before, weekly, after);
    }

    /**
     * A schedule change must not push an EXISTING appointment out of the schedule.
     * Only appointments that were covered before the change and are not covered
     * after it count as "broken"; older appointments that never fitted a schedule
     * (created before schedules existed) do not block unrelated edits.
     */
    private void assertNoBrokenAppointments(
            Long masterId,
            Map<Integer, List<DayInterval>> weeklyBefore, List<Interval> timeOffBefore,
            Map<Integer, List<DayInterval>> weeklyAfter, List<Interval> timeOffAfter
    ) {
        List<Appointment> broken = appointmentRepository
                .findByMaster_IdAndEndTimeGreaterThanAndStatusNotOrderByStartTimeAsc(
                        masterId, LocalDateTime.now(clock), AppointmentStatus.CANCELED)
                .stream()
                .filter(appointment -> {
                    Interval period = new Interval(appointment.getStartTime(), appointment.getEndTime());
                    return ScheduleRules.isCovered(period, weeklyBefore, timeOffBefore)
                            && !ScheduleRules.isCovered(period, weeklyAfter, timeOffAfter);
                })
                .toList();
        if (!broken.isEmpty()) {
            throw new ConflictException("Изменение затрагивает предстоящие записи (" + broken.size()
                    + "), первая: " + broken.get(0).getStartTime().format(DATE_TIME)
                    + ". Сначала перенесите или отмените их.");
        }
    }

    private static String describe(List<DayInterval> working) {
        return ScheduleRules.normalize(working).stream()
                .map(interval -> interval.from().format(HHMM) + "–" + interval.to().format(HHMM))
                .collect(Collectors.joining(", "));
    }

    private static String label(TimeOffType type) {
        return switch (type) {
            case DAY_OFF -> "выходной";
            case VACATION -> "отпуск";
            case SICK_LEAVE -> "больничный";
            case BREAK -> "перерыв";
            case OTHER -> "нерабочее время";
        };
    }
}