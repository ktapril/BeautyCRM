package ru.angeliclik.crm.schedule.dto;

import ru.angeliclik.crm.schedule.WorkingHours;

import java.time.format.DateTimeFormatter;

public record WorkingHoursResponse(Long id, int weekday, String startTime, String endTime) {

    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");

    public static WorkingHoursResponse of(WorkingHours row) {
        return new WorkingHoursResponse(
            row.getId(),
            row.getWeekday(),
            row.getStartTime().format(HHMM),
            row.getEndTime().format(HHMM)
        );
    }
}
