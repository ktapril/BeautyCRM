package ru.angeliclik.crm.catalog.dto;

import jakarta.validation.constraints.NotNull;

public record ServiceStatusRequest(
    @NotNull(message = "Укажите статус услуги (active: true или false)")
    Boolean active
) {}
