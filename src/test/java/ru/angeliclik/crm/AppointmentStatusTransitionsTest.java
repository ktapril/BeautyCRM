package ru.angeliclik.crm;

import org.junit.jupiter.api.Test;
import ru.angeliclik.crm.model.Appointment;
import ru.angeliclik.crm.model.AppointmentStatus;
import ru.angeliclik.crm.model.AppointmentStatusTransitions;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Модульные тесты правил переходов статусов.
 *
 * Чистый JUnit без Spring и БД — по образцу ScheduleRulesTest.
 */
class AppointmentStatusTransitionsTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 25, 14, 0);

    private Appointment appointment(LocalDateTime start, LocalDateTime end, AppointmentStatus status) {
        Appointment a = new Appointment();
        a.setStartTime(start);
        a.setEndTime(end);
        a.setStatus(status);
        return a;
    }

    // ---------------------------------------------------------------- матрица

    @Test
    void scheduledCanTransitionToAllActive() {
        assertTrue(AppointmentStatusTransitions.canTransition(
                AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED));
        assertTrue(AppointmentStatusTransitions.canTransition(
                AppointmentStatus.SCHEDULED, AppointmentStatus.COMPLETED));
        assertTrue(AppointmentStatusTransitions.canTransition(
                AppointmentStatus.SCHEDULED, AppointmentStatus.CANCELED));
        assertTrue(AppointmentStatusTransitions.canTransition(
                AppointmentStatus.SCHEDULED, AppointmentStatus.NO_SHOW));
    }

    @Test
    void confirmedCanTransitionToTerminal() {
        assertTrue(AppointmentStatusTransitions.canTransition(
                AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED));
        assertTrue(AppointmentStatusTransitions.canTransition(
                AppointmentStatus.CONFIRMED, AppointmentStatus.CANCELED));
        assertTrue(AppointmentStatusTransitions.canTransition(
                AppointmentStatus.CONFIRMED, AppointmentStatus.NO_SHOW));
    }

    @Test
    void confirmedCannotGoBackToScheduled() {
        assertFalse(AppointmentStatusTransitions.canTransition(
                AppointmentStatus.CONFIRMED, AppointmentStatus.SCHEDULED));
    }

    @Test
    void terminalStatusesCannotTransitionAnywhere() {
        AppointmentStatus[] terminals = {
                AppointmentStatus.COMPLETED,
                AppointmentStatus.CANCELED,
                AppointmentStatus.NO_SHOW
        };
        for (AppointmentStatus terminal : terminals) {
            for (AppointmentStatus target : AppointmentStatus.values()) {
                assertFalse(AppointmentStatusTransitions.canTransition(terminal, target),
                        "Терминальный " + terminal + " не должен переходить в " + target);
            }
        }
    }

    @Test
    void sameStatusIsForbidden() {
        for (AppointmentStatus status : AppointmentStatus.values()) {
            assertFalse(AppointmentStatusTransitions.canTransition(status, status),
                    "Переход " + status + " → " + status + " должен быть запрещён");
        }
    }

    @Test
    void nullStatusesAreForbidden() {
        assertFalse(AppointmentStatusTransitions.canTransition(null, AppointmentStatus.COMPLETED));
        assertFalse(AppointmentStatusTransitions.canTransition(AppointmentStatus.SCHEDULED, null));
        assertFalse(AppointmentStatusTransitions.canTransition(null, null));
    }

    // ---------------------------------------------------------------- время

    @Test
    void completedOnlyForPastAppointments() {
        Appointment past = appointment(NOW.minusHours(2), NOW.minusHours(1), AppointmentStatus.SCHEDULED);
        assertDoesNotThrow(() ->
                AppointmentStatusTransitions.validateTimeRules(past, AppointmentStatus.COMPLETED, NOW));

        Appointment future = appointment(NOW.plusHours(1), NOW.plusHours(2), AppointmentStatus.SCHEDULED);
        IllegalStateException ex = assertThrows(IllegalStateException.class, () ->
                AppointmentStatusTransitions.validateTimeRules(future, AppointmentStatus.COMPLETED, NOW));
        assertTrue(ex.getMessage().contains("завершить"));
    }

    @Test
    void noShowOnlyAfterStart() {
        Appointment past = appointment(NOW.minusHours(1), NOW, AppointmentStatus.SCHEDULED);
        assertDoesNotThrow(() ->
                AppointmentStatusTransitions.validateTimeRules(past, AppointmentStatus.NO_SHOW, NOW));

        Appointment future = appointment(NOW.plusHours(1), NOW.plusHours(2), AppointmentStatus.SCHEDULED);
        assertThrows(IllegalStateException.class, () ->
                AppointmentStatusTransitions.validateTimeRules(future, AppointmentStatus.NO_SHOW, NOW));
    }

    @Test
    void confirmedOnlyForFuture() {
        Appointment future = appointment(NOW.plusHours(1), NOW.plusHours(2), AppointmentStatus.SCHEDULED);
        assertDoesNotThrow(() ->
                AppointmentStatusTransitions.validateTimeRules(future, AppointmentStatus.CONFIRMED, NOW));

        Appointment past = appointment(NOW.minusHours(2), NOW.minusHours(1), AppointmentStatus.SCHEDULED);
        assertThrows(IllegalStateException.class, () ->
                AppointmentStatusTransitions.validateTimeRules(past, AppointmentStatus.CONFIRMED, NOW));
    }

    @Test
    void canceledAlwaysAllowed() {
        Appointment past = appointment(NOW.minusHours(2), NOW.minusHours(1), AppointmentStatus.SCHEDULED);
        Appointment future = appointment(NOW.plusHours(1), NOW.plusHours(2), AppointmentStatus.SCHEDULED);

        assertDoesNotThrow(() ->
                AppointmentStatusTransitions.validateTimeRules(past, AppointmentStatus.CANCELED, NOW));
        assertDoesNotThrow(() ->
                AppointmentStatusTransitions.validateTimeRules(future, AppointmentStatus.CANCELED, NOW));
    }

    @Test
    void boundaryStartEqualsNow_isPastForConfirmed() {
        // startTime == now — это НЕ "будущая" запись, поэтому CONFIRMED запрещён
        Appointment boundary = appointment(NOW, NOW.plusHours(1), AppointmentStatus.SCHEDULED);
        assertThrows(IllegalStateException.class, () ->
                AppointmentStatusTransitions.validateTimeRules(boundary, AppointmentStatus.CONFIRMED, NOW));
    }

    @Test
    void boundaryEndEqualsNow_isPastForCompleted() {
        // endTime == now — запись уже окончилась, COMPLETED разрешён
        Appointment boundary = appointment(NOW.minusHours(1), NOW, AppointmentStatus.SCHEDULED);
        assertDoesNotThrow(() ->
                AppointmentStatusTransitions.validateTimeRules(boundary, AppointmentStatus.COMPLETED, NOW));
    }
}