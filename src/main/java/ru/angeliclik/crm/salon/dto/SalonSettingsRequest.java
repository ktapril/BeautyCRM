package ru.angeliclik.crm.salon.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Editable salon settings. Deliberately does NOT contain id, active, timezone,
 * minCancelHours or createdAt: those must not be changeable from the UI.
 * {@code active} in particular is what SalonContext relies on - switching it
 * off would leave the application without a salon.
 */
public record SalonSettingsRequest(

        @NotBlank(message = "Укажите название салона")
        @Size(max = 150, message = "Название салона не должно быть длиннее 150 символов")
        String name,

        @Size(max = 255, message = "Адрес не должен быть длиннее 255 символов")
        String address,

        @Size(max = 30, message = "Телефон не должен быть длиннее 30 символов")
        @Pattern(regexp = "^[+0-9()\\s-]*$", message = "Телефон содержит недопустимые символы")
        String phone,

        @Size(max = 150, message = "Email не должен быть длиннее 150 символов")
        String email,

        @Size(max = 1000, message = "Описание не должно быть длиннее 1000 символов")
        String description,

        @NotNull(message = "Укажите шаг сетки записи")
        Integer slotStepMinutes,

        @NotNull(message = "Укажите минимальное время до записи")
        @Min(value = 0, message = "Минимальное время до записи: от 0 до 1440 минут")
        @Max(value = 1440, message = "Минимальное время до записи: от 0 до 1440 минут")
        Integer minBookingLeadMinutes
) {}