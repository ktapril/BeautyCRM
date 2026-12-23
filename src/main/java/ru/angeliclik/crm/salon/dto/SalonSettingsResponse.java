package ru.angeliclik.crm.salon.dto;

import ru.angeliclik.crm.salon.Salon;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Salon settings as shown on the Settings page. Read-only fields are included
 * for transparency; {@code allowedSlotSteps} is sent so the UI offers exactly
 * what the database CHECK constraint accepts.
 */
public record SalonSettingsResponse(
        Long id,
        String name,
        String address,
        String phone,
        String email,
        String description,
        String timezone,
        int slotStepMinutes,
        int minBookingLeadMinutes,
        int minCancelHours,
        boolean active,
        LocalDateTime createdAt,
        List<Integer> allowedSlotSteps
) {
    public static SalonSettingsResponse of(Salon salon, List<Integer> allowedSlotSteps) {
        return new SalonSettingsResponse(
                salon.getId(),
                salon.getName(),
                salon.getAddress(),
                salon.getPhone(),
                salon.getEmail(),
                salon.getDescription(),
                salon.getTimezone(),
                salon.getSlotStepMinutes(),
                salon.getMinBookingLeadMinutes(),
                salon.getMinCancelHours(),
                salon.isActive(),
                salon.getCreatedAt(),
                allowedSlotSteps
        );
    }
}