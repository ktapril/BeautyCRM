package ru.angeliclik.crm.schedule;

/** Values must match the CHECK constraint chk_time_off_type (migration V4). */
public enum TimeOffType {
    DAY_OFF,
    VACATION,
    SICK_LEAVE,
    BREAK,
    OTHER
}
