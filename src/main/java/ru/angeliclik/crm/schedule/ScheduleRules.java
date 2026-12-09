package ru.angeliclik.crm.schedule;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/**
 * Pure scheduling rules: no Spring, no database. The same functions are used
 * to offer free slots, to validate a new appointment and to protect existing
 * appointments when a schedule is edited - so these three can never disagree.
 *
 * Conventions
 *  - all intervals are half-open [start, end): 10:00-11:00 and 11:00-12:00 do not overlap
 *  - a working interval never crosses midnight (TIME column: from < to, same day)
 *  - the booking grid of a day starts at the beginning of every (merged) working
 *    interval and advances by the salon's slot step
 */
public final class ScheduleRules {

    private ScheduleRules() {}

    /** A period on the calendar: appointment, time off. */
    public record Interval(LocalDateTime start, LocalDateTime end) {
        public Interval {
            if (start == null || end == null || !end.isAfter(start)) {
                throw new IllegalArgumentException("Interval end must be after its start");
            }
        }

        public boolean overlaps(Interval other) {
            return start.isBefore(other.end) && end.isAfter(other.start);
        }

        public boolean contains(Interval other) {
            return !other.start.isBefore(start) && !other.end.isAfter(end);
        }
    }

    /** A working interval inside one day, e.g. 09:00-13:00. */
    public record DayInterval(LocalTime from, LocalTime to) {
        public DayInterval {
            if (from == null || to == null || !to.isAfter(from)) {
                throw new IllegalArgumentException("Working interval end must be after its start");
            }
        }

        public boolean overlaps(DayInterval other) {
            return from.isBefore(other.to) && to.isAfter(other.from);
        }
    }

    /** Sorts intervals and merges overlapping or touching ones (09-13 + 13-18 -> 09-18). */
    public static List<DayInterval> normalize(List<DayInterval> intervals) {
        List<DayInterval> sorted = new ArrayList<>(intervals);
        sorted.sort(Comparator.comparing(DayInterval::from));

        List<DayInterval> result = new ArrayList<>();
        for (DayInterval current : sorted) {
            if (!result.isEmpty() && !current.from().isAfter(result.get(result.size() - 1).to())) {
                DayInterval last = result.remove(result.size() - 1);
                LocalTime end = current.to().isAfter(last.to()) ? current.to() : last.to();
                result.add(new DayInterval(last.from(), end));
            } else {
                result.add(current);
            }
        }
        return result;
    }

    /** Is the whole period inside ONE working interval of its day? */
    public static boolean fitsWorkingTime(Interval period, List<DayInterval> workingOfThatDay) {
        if (!period.start().toLocalDate().equals(period.end().toLocalDate())) {
            return false;
        }

        LocalDate date = period.start().toLocalDate();
        for (DayInterval day : normalize(workingOfThatDay)) {
            Interval working = new Interval(date.atTime(day.from()), date.atTime(day.to()));
            if (working.contains(period)) {
                return true;
            }
        }
        return false;
    }

    public static boolean overlapsAny(Interval period, List<Interval> others) {
        for (Interval other : others) {
            if (period.overlaps(other)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Start times that can be offered to a client for one service.
     * A start is offered only if the whole service fits into a working interval,
     * does not overlap any busy period (appointments, time off) and is in the future.
     */
    public static List<LocalTime> freeSlotStarts(
            LocalDate date,
            List<DayInterval> workingOfThatDay,
            List<Interval> busy,
            int durationMinutes,
            int stepMinutes,
            LocalDateTime now
    ) {
        if (durationMinutes <= 0 || stepMinutes <= 0) {
            throw new IllegalArgumentException("Duration and step must be positive");
        }

        List<LocalTime> result = new ArrayList<>();

        for (DayInterval day : normalize(workingOfThatDay)) {
            LocalDateTime windowEnd = date.atTime(day.to());
            LocalDateTime start = date.atTime(day.from());

            while (!start.plusMinutes(durationMinutes).isAfter(windowEnd)) {
                Interval candidate = new Interval(start, start.plusMinutes(durationMinutes));

                if (start.isAfter(now) && !overlapsAny(candidate, busy)) {
                    result.add(start.toLocalTime());
                }

                start = start.plusMinutes(stepMinutes);
            }
        }

        return result;
    }

    /**
     * Is an existing appointment compatible with a weekly schedule + time off?
     * weekly: ISO weekday (1 = Monday ... 7 = Sunday) -> working intervals.
     */
    public static boolean isCovered(
            Interval appointment,
            Map<Integer, List<DayInterval>> weekly,
            List<Interval> timeOff
    ) {
        int weekday = appointment.start().getDayOfWeek().getValue();
        List<DayInterval> working = weekly.getOrDefault(weekday, List.of());

        return fitsWorkingTime(appointment, working) && !overlapsAny(appointment, timeOff);
    }
}
