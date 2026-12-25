package ru.angeliclik.crm.dto;

import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

/**
 * Запрос на перенос записи клиентом.
 * Все поля опциональны: null = не менять.
 * clientId НЕ принимается — определяется на backend из авторизации.
 */
public record ClientAppointmentUpdateRequest(
    Long serviceId,
    Long masterId,
    LocalDateTime startTime,
    @Size(max = 2000, message = "Примечание не должно быть длиннее 2000 символов")
    String notes
) {}