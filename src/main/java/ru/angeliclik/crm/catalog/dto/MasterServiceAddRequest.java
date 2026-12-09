package ru.angeliclik.crm.catalog.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/** Assign a service to a master. Personal price and duration are optional. */
public record MasterServiceAddRequest(

    @NotNull(message = "Укажите услугу")
    Long serviceId,

    @DecimalMin(value = "0.00", message = "Стоимость не может быть отрицательной")
    @Digits(integer = 8, fraction = 2, message = "Стоимость: не более 8 цифр до запятой и 2 после")
    BigDecimal customPrice,

    @Min(value = 1, message = "Продолжительность должна быть не меньше 1 минуты")
    @Max(value = 720, message = "Продолжительность не может превышать 720 минут")
    Integer customDurationMinutes

) {}
