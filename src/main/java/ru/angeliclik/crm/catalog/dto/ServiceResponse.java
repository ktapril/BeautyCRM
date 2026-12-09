package ru.angeliclik.crm.catalog.dto;

import ru.angeliclik.crm.catalog.BeautyService;

import java.math.BigDecimal;

public record ServiceResponse(
    Long id,
    String name,
    String description,
    BigDecimal price,
    int durationMinutes,
    boolean active
) {
    public static ServiceResponse of(BeautyService service) {
        return new ServiceResponse(
            service.getId(),
            service.getName(),
            service.getDescription(),
            service.getPrice(),
            service.getDurationMinutes(),
            service.isActive()
        );
    }
}
