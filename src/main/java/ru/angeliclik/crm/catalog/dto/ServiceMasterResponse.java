package ru.angeliclik.crm.catalog.dto;

import java.math.BigDecimal;

/**
 * Мастер, оказывающий услугу.
 * Используется в GET /api/services/{serviceId}/masters.
 */
public record ServiceMasterResponse(
    Long masterId,
    String fullName,
    String specialization,
    String photoUrl,
    BigDecimal customPrice,
    Integer customDurationMinutes,
    BigDecimal effectivePrice,
    int effectiveDurationMinutes
) {}