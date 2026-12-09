package ru.angeliclik.crm.catalog.dto;

import java.math.BigDecimal;

/** One service of one master, with catalog values, personal values and the effective ones. */
public record MasterServiceResponse(
    Long serviceId,
    String name,
    String description,
    boolean active,
    BigDecimal price,
    int durationMinutes,
    BigDecimal customPrice,
    Integer customDurationMinutes,
    BigDecimal effectivePrice,
    int effectiveDurationMinutes
) {}
