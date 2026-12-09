package ru.angeliclik.crm.catalog.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ServiceRequest(

    @NotBlank(message = "Введите название услуги")
    @Size(max = 150, message = "Название услуги не должно быть длиннее 150 символов")
    String name,

    @Size(max = 1000, message = "Описание не должно быть длиннее 1000 символов")
    String description,

    @NotNull(message = "Укажите стоимость услуги")
    @DecimalMin(value = "0.00", message = "Стоимость не может быть отрицательной")
    @Digits(integer = 8, fraction = 2, message = "Стоимость: не более 8 цифр до запятой и 2 после")
    BigDecimal price,

    @NotNull(message = "Укажите продолжительность услуги в минутах")
    @Min(value = 1, message = "Продолжительность должна быть не меньше 1 минуты")
    @Max(value = 720, message = "Продолжительность не может превышать 720 минут")
    Integer durationMinutes,

    /** Optional. New services are active by default. */
    Boolean active

) {}
