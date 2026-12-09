package ru.angeliclik.crm.schedule.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalTime;

/** weekday: 1 = Monday ... 7 = Sunday. Times: "HH:mm", minute precision, same day. */
public record WorkingHoursRequest(

    @NotNull(message = "Укажите день недели (1 = понедельник ... 7 = воскресенье)")
    @Min(value = 1, message = "День недели: от 1 (понедельник) до 7 (воскресенье)")
    @Max(value = 7, message = "День недели: от 1 (понедельник) до 7 (воскресенье)")
    Integer weekday,

    @NotNull(message = "Укажите время начала работы")
    LocalTime startTime,

    @NotNull(message = "Укажите время окончания работы")
    LocalTime endTime

) {}
