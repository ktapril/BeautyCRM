package ru.angeliclik.crm.schedule.dto;

import ru.angeliclik.crm.schedule.TimeOff;
import ru.angeliclik.crm.schedule.TimeOffType;

import java.time.LocalDateTime;

public record TimeOffResponse(Long id, LocalDateTime startAt, LocalDateTime endAt, TimeOffType type, String reason) {

    public static TimeOffResponse of(TimeOff row) {
        return new TimeOffResponse(row.getId(), row.getStartAt(), row.getEndAt(), row.getType(), row.getReason());
    }
}
