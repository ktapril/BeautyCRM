package ru.angeliclik.crm.model;

/**
 * Appointment lifecycle. Values must match the CHECK constraint
 * chk_appointments_status (migration V5).
 *
 * SCHEDULED -> CONFIRMED -> COMPLETED
 *      \           \-----> NO_SHOW
 *       \----------------> CANCELED
 */
public enum AppointmentStatus {
    SCHEDULED,
    CONFIRMED,
    COMPLETED,
    CANCELED,
    NO_SHOW
}
