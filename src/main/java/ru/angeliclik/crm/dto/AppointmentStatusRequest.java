package ru.angeliclik.crm.dto;

import jakarta.validation.constraints.NotNull;
import ru.angeliclik.crm.model.AppointmentStatus;

/**
 * Запрос на смену статуса записи.
 *
 * Отдельный DTO, а не расширение AppointmentRequest, потому что:
 *   - смена статуса не меняет время/клиента/услугу;
 *   - валидация здесь проще (только @NotNull);
 *   - не смешиваются два разных сценария использования.
 */
public record AppointmentStatusRequest(
        @NotNull(message = "Укажите новый статус записи")
        AppointmentStatus status
) {}