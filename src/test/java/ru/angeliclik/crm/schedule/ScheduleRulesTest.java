package ru.angeliclik.crm.schedule;

import org.junit.jupiter.api.Test;
import ru.angeliclik.crm.schedule.ScheduleRules.DayInterval;
import ru.angeliclik.crm.schedule.ScheduleRules.Interval;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ScheduleRulesTest {

    private static final LocalDate DAY = LocalDate.of(2030, 3, 4);          // a Monday
    private static final LocalDateTime LONG_AGO = DAY.minusDays(30).atStartOfDay();

    private static LocalTime t(String hhmm) {
        return LocalTime.parse(hhmm);
    }

    private static DayInterval work(String from, String to) {
        return new DayInterval(t(from), t(to));
    }

    private static Interval busy(String from, String to) {
        return new Interval(DAY.atTime(t(from)), DAY.atTime(t(to)));
    }

    private static List<LocalTime> slots(List<DayInterval> working, List<Interval> busy, int duration, int step) {
        return ScheduleRules.freeSlotStarts(DAY, working, busy, duration, step, LONG_AGO);
    }

    private static List<LocalTime> times(String... hhmm) {
        return java.util.Arrays.stream(hhmm).map(ScheduleRulesTest::t).toList();
    }

    // ------------------------------------------------------------ free slots

    @Test
    void example_from_requirements_10to14_60min_booked_11to12() {
        // works 10:00-14:00, service 60 min, existing appointment 11:00-12:00, step 60
        List<LocalTime> result = slots(List.of(work("10:00", "14:00")), List.of(busy("11:00", "12:00")), 60, 60);

        assertEquals(times("10:00", "12:00", "13:00"), result);
    }

    @Test
    void stepThirtyMinutes_andOverlappingStartsAreExcluded() {
        List<LocalTime> result = slots(List.of(work("10:00", "14:00")), List.of(busy("11:00", "12:00")), 60, 30);

        // 10:30-11:30 and 11:30-12:30 overlap the booking; 12:00-13:00 is fine
        assertEquals(times("10:00", "12:00", "12:30", "13:00"), result);
    }

    @Test
    void lastSlotMustEndNoLaterThanWorkingDayEnd() {
        List<LocalTime> result = slots(List.of(work("10:00", "14:00")), List.of(), 90, 30);

        assertEquals(times("10:00", "10:30", "11:00", "11:30", "12:00", "12:30"), result);
        assertFalse(result.contains(t("13:00")), "13:00 + 90 min would end at 14:30");
    }

    @Test
    void serviceLongerThanWorkingIntervalGivesNoSlots() {
        assertEquals(List.of(), slots(List.of(work("10:00", "11:00")), List.of(), 90, 30));
    }

    @Test
    void exactFit_isAllowed() {
        assertEquals(times("10:00"), slots(List.of(work("10:00", "11:00")), List.of(), 60, 30));
    }

    @Test
    void touchingBookingsDoNotBlock_halfOpenIntervals() {
        // booking 11:00-12:00: a service ending exactly at 11:00 or starting exactly at 12:00 is fine
        List<LocalTime> result = slots(List.of(work("10:00", "13:00")), List.of(busy("11:00", "12:00")), 60, 60);

        assertEquals(times("10:00", "12:00"), result);
    }

    @Test
    void lunchBreak_twoIntervals_noSlotAcrossTheBreak() {
        List<LocalTime> result = slots(List.of(work("09:00", "13:00"), work("14:00", "18:00")), List.of(), 60, 60);

        assertEquals(times("09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00"), result);
    }

    @Test
    void touchingIntervalsAreMerged_soServiceMayCrossTheJoint() {
        // 09-13 and 13-18 are one continuous working period
        List<LocalTime> result = slots(List.of(work("09:00", "13:00"), work("13:00", "15:00")), List.of(), 120, 60);

        assertTrue(result.contains(t("12:00")), "12:00-14:00 crosses the joint of two touching intervals");
    }

    @Test
    void timeOffInsideTheDayRemovesOverlappingSlots() {
        List<LocalTime> result = slots(List.of(work("10:00", "14:00")), List.of(busy("12:00", "13:00")), 60, 60);

        assertEquals(times("10:00", "11:00", "13:00"), result);
    }

    @Test
    void noWorkingIntervalsMeansNoSlots() {
        assertEquals(List.of(), slots(List.of(), List.of(), 60, 30));
    }

    @Test
    void slotsInThePastAreNotOffered() {
        LocalDateTime now = DAY.atTime(11, 0);

        List<LocalTime> result = ScheduleRules.freeSlotStarts(
                DAY, List.of(work("10:00", "14:00")), List.of(), 60, 60, now);

        assertEquals(times("12:00", "13:00"), result, "11:00 is not after 'now', so only later starts remain");
    }

    @Test
    void gridIsAnchoredToTheStartOfTheWorkingInterval() {
        List<LocalTime> result = slots(List.of(work("09:10", "11:10")), List.of(), 60, 30);

        assertEquals(times("09:10", "09:40", "10:10"), result);
    }

    @Test
    void invalidArgumentsAreRejected() {
        assertThrows(IllegalArgumentException.class, () -> slots(List.of(work("10:00", "14:00")), List.of(), 0, 30));
        assertThrows(IllegalArgumentException.class, () -> slots(List.of(work("10:00", "14:00")), List.of(), 60, 0));
        assertThrows(IllegalArgumentException.class, () -> work("14:00", "10:00"));
        assertThrows(IllegalArgumentException.class, () -> busy("12:00", "12:00"));
    }

    // ------------------------------------------------- consistency with create

    @Test
    void everyOfferedSlot_isAcceptedByTheBookingCheck() {
        // the contract: a time shown to the client must be accepted by the backend
        List<DayInterval> working = List.of(work("09:00", "13:00"), work("14:00", "18:00"));
        List<Interval> busyList = List.of(busy("10:00", "11:30"), busy("15:00", "16:00"));
        int duration = 45;

        for (LocalTime start : slots(working, busyList, duration, 15)) {
            Interval candidate = new Interval(DAY.atTime(start), DAY.atTime(start).plusMinutes(duration));
            assertTrue(ScheduleRules.fitsWorkingTime(candidate, working), "slot " + start + " must fit working time");
            assertFalse(ScheduleRules.overlapsAny(candidate, busyList), "slot " + start + " must be free");
        }
    }

    @Test
    void everyStartThatIsNotOffered_isRejectedByTheBookingCheck() {
        List<DayInterval> working = List.of(work("09:00", "13:00"), work("14:00", "18:00"));
        List<Interval> busyList = List.of(busy("10:00", "11:30"));
        int duration = 60;
        List<LocalTime> offered = slots(working, busyList, duration, 30);

        for (int minute = 0; minute < 24 * 60; minute += 30) {
            LocalTime start = LocalTime.of(minute / 60, minute % 60);
            LocalDateTime from = DAY.atTime(start);
            if (from.plusMinutes(duration).toLocalDate().isAfter(DAY)) {
                continue;
            }
            Interval candidate = new Interval(from, from.plusMinutes(duration));
            boolean acceptable = ScheduleRules.fitsWorkingTime(candidate, working)
                    && !ScheduleRules.overlapsAny(candidate, busyList);

            assertEquals(offered.contains(start), acceptable, "grid start " + start);
        }
    }

    @Test
    void appointmentAcrossMidnightNeverFits() {
        Interval overnight = new Interval(DAY.atTime(23, 30), DAY.plusDays(1).atTime(0, 30));

        assertFalse(ScheduleRules.fitsWorkingTime(overnight, List.of(work("09:00", "23:59"))));
    }

    // ------------------------------------------------------------- normalize

    @Test
    void normalizeSortsAndMerges() {
        assertEquals(
                List.of(work("09:00", "13:00"), work("14:00", "18:00")),
                ScheduleRules.normalize(List.of(work("14:00", "16:00"), work("09:00", "11:00"), work("11:00", "13:00"), work("15:00", "18:00"))));
    }

    // ------------------------------------------------ schedule-change guard

    private static final Map<Integer, List<DayInterval>> MONDAY_9_18 = Map.of(1, List.of(work("09:00", "18:00")));

    @Test
    void appointmentIsCovered_whenInsideWorkingTimeAndNotInTimeOff() {
        assertTrue(ScheduleRules.isCovered(busy("10:00", "11:00"), MONDAY_9_18, List.of()));
    }

    @Test
    void appointmentIsNotCovered_onAnotherWeekdayOrOutsideHoursOrInTimeOff() {
        Interval tuesday = new Interval(DAY.plusDays(1).atTime(10, 0), DAY.plusDays(1).atTime(11, 0));

        assertFalse(ScheduleRules.isCovered(tuesday, MONDAY_9_18, List.of()), "master does not work on Tuesday");
        assertFalse(ScheduleRules.isCovered(busy("17:30", "18:30"), MONDAY_9_18, List.of()), "ends after closing");
        assertFalse(ScheduleRules.isCovered(busy("10:00", "11:00"), MONDAY_9_18, List.of(busy("10:30", "12:00"))), "time off");
    }

    @Test
    void shrinkingTheScheduleBreaksOnlyAppointmentsThatWereCovered() {
        Interval appointment = busy("16:00", "17:00");
        Map<Integer, List<DayInterval>> before = MONDAY_9_18;
        Map<Integer, List<DayInterval>> after = Map.of(1, List.of(work("09:00", "15:00")));

        boolean broken = ScheduleRules.isCovered(appointment, before, List.of())
                && !ScheduleRules.isCovered(appointment, after, List.of());
        assertTrue(broken, "16:00 was covered and is not covered any more");

        // an appointment that never fitted the schedule (legacy data) is not "broken" by an unrelated edit
        Interval legacy = new Interval(DAY.plusDays(2).atTime(10, 0), DAY.plusDays(2).atTime(11, 0));
        boolean legacyBroken = ScheduleRules.isCovered(legacy, before, List.of())
                && !ScheduleRules.isCovered(legacy, after, List.of());
        assertFalse(legacyBroken);
    }
}
