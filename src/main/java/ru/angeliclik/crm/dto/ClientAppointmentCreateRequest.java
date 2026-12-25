package ru.angeliclik.crm.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

/**
 * Запрос на создание записи клиентом.
 * clientId НЕ принимается — определяется на backend из авторизации.
 */
public record ClientAppointmentCreateRequest(
    @NotNull(message = "Укажите услугу")
    Long serviceId,
    
    @NotNull(message = "Укажите мастера")
    Long masterId,
    
    @NotNull(message = "Укажите дату и время")
    LocalDateTime startTime,
    
    @Size(max = 2000, message = "Примечание не должно быть длиннее 2000 символов")
    String notes
) {}