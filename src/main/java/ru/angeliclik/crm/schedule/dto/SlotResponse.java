package ru.angeliclik.crm.schedule.dto;

/** A bookable period: start and end as "HH:mm". */
public record SlotResponse(String start, String end) {}
