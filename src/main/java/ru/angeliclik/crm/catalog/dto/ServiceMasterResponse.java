package ru.angeliclik.crm.catalog.dto;

import java.math.BigDecimal;

/** A master who performs a service. Contact data is intentionally not included. */
public record ServiceMasterResponse(
    Long masterId,
    String fullName,
    String specialization,
    BigDecimal customPrice,
    Integer customDurationMinutes,
    BigDecimal effectivePrice,
    int effectiveDurationMinutes
) {}
