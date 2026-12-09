package ru.angeliclik.crm.schedule.dto;

import java.util.List;

public record ScheduleResponse(
    Long masterId,
    List<WorkingHoursResponse> workingHours,
    List<TimeOffResponse> timeOff
) {}
