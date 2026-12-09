package ru.angeliclik.crm.schedule.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import ru.angeliclik.crm.schedule.TimeOffType;

import java.time.LocalDateTime;

/**
 * A period when the master is not available. A whole day off is
 * startAt = "2030-03-05T00:00:00", endAt = "2030-03-06T00:00:00".
 */
public record TimeOffRequest(

    @NotNull(message = "Укажите начало нерабочего периода")
    LocalDateTime startAt,

    @NotNull(message = "Укажите окончание нерабочего периода")
    LocalDateTime endAt,

    @NotNull(message = "Укажите тип: DAY_OFF, VACATION, SICK_LEAVE, BREAK или OTHER")
    TimeOffType type,

    @Size(max = 255, message = "Причина не должна быть длиннее 255 символов")
    String reason

) {}
