package ru.angeliclik.crm.catalog.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import java.math.BigDecimal;

/** Personal price/duration of a master for a service. null = use the catalog value. */
public record MasterServiceValuesRequest(

    @DecimalMin(value = "0.00", message = "Стоимость не может быть отрицательной")
    @Digits(integer = 8, fraction = 2, message = "Стоимость: не более 8 цифр до запятой и 2 после")
    BigDecimal customPrice,

    @Min(value = 1, message = "Продолжительность должна быть не меньше 1 минуты")
    @Max(value = 720, message = "Продолжительность не может превышать 720 минут")
    Integer customDurationMinutes

) {}
