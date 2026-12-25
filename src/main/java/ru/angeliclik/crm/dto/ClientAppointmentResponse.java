package ru.angeliclik.crm.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * DTO записи для клиентского кабинета.
 * Не возвращает JPA-сущность Appointment напрямую.
 */
public record ClientAppointmentResponse(
    Long id,
    String serviceName,
    Long masterId,
    String masterName,
    String masterPhotoUrl,
    LocalDateTime startTime,
    LocalDateTime endTime,
    BigDecimal price,
    int durationMinutes,
    String status,
    String notes
) {}