package ru.angeliclik.crm.model;

import java.time.LocalDateTime;

/**
 * Правила переходов между статусами записи.
 *
 * Чистый класс без Spring: не зависит от БД, легко тестируется.
 * Используется AppointmentService для валидации смены статуса.
 *
 * Матрица переходов:
 *   SCHEDULED  → CONFIRMED, COMPLETED, CANCELED, NO_SHOW
 *   CONFIRMED  → COMPLETED, CANCELED, NO_SHOW
 *   COMPLETED  → (терминальный)
 *   CANCELED   → (терминальный)
 *   NO_SHOW    → (терминальный)
 *
 * Временны́е правила:
 *   COMPLETED  — только если endTime <= now (нельзя завершить будущую запись)
 *   NO_SHOW    — только если startTime <= now (нельзя отметить неявку до начала)
 *   CONFIRMED  — только если startTime > now (нельзя подтвердить прошедшую)
 *   CANCELED   — всегда (в любой момент)
 */
public final class AppointmentStatusTransitions {

    private AppointmentStatusTransitions() {}

    /**
     * Разрешён ли переход из одного статуса в другой.
     * Переход в тот же статус или из null считается запрещённым.
     */
    public static boolean canTransition(AppointmentStatus from, AppointmentStatus to) {
        if (from == null || to == null || from == to) {
            return false;
        }
        return switch (from) {
            case SCHEDULED -> to == AppointmentStatus.CONFIRMED
                    || to == AppointmentStatus.COMPLETED
                    || to == AppointmentStatus.CANCELED
                    || to == AppointmentStatus.NO_SHOW;
            case CONFIRMED -> to == AppointmentStatus.COMPLETED
                    || to == AppointmentStatus.CANCELED
                    || to == AppointmentStatus.NO_SHOW;
            case COMPLETED, CANCELED, NO_SHOW -> false;
        };
    }

    /**
     * Проверяет временны́е правила для перехода.
     *
     * @throws IllegalStateException если переход нарушает временны́е правила
     */
    public static void validateTimeRules(
            Appointment appointment,
            AppointmentStatus target,
            LocalDateTime now
    ) {
        switch (target) {
            case COMPLETED:
                if (appointment.getEndTime().isAfter(now)) {
                    throw new IllegalStateException(
                            "Нельзя завершить запись, которая ещё не окончилась");
                }
                break;
            case NO_SHOW:
                if (appointment.getStartTime().isAfter(now)) {
                    throw new IllegalStateException(
                            "Нельзя отметить неявку до начала записи");
                }
                break;
            case CONFIRMED:
                if (!appointment.getStartTime().isAfter(now)) {
                    throw new IllegalStateException(
                            "Нельзя подтвердить прошедшую запись");
                }
                break;
            case CANCELED:
                // Отмена разрешена в любой момент
                break;
            case SCHEDULED:
                // Переход в SCHEDULED из других статусов невозможен
                // (canTransition вернёт false раньше, чем дойдёт до сюда)
                break;
        }
    }
}