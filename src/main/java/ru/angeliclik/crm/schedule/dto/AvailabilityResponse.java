package ru.angeliclik.crm.schedule.dto;

import java.time.LocalDate;
import java.util.List;

public record AvailabilityResponse(
    Long masterId,
    Long serviceId,
    LocalDate date,
    int durationMinutes,
    int stepMinutes,
    List<SlotResponse> slots
) {}
