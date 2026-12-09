package ru.angeliclik.crm.schedule;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

/**
 * A period when the master is NOT available although the weekly template says
 * so: day off, vacation, sick leave, a one-off break.
 * Several days of vacation = one row (start_at .. end_at).
 */
@Entity
@Table(name = "time_off")
public class TimeOff {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long masterId;

    @Column(nullable = false)
    private LocalDateTime startAt;

    @Column(nullable = false)
    private LocalDateTime endAt;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private TimeOffType type = TimeOffType.DAY_OFF;

    @Column(length = 255)
    private String reason;

    @Column(nullable = false, insertable = false, updatable = false)
    private LocalDateTime createdAt;

    public TimeOff() {}

    public Long getId() { return id; }
    public Long getMasterId() { return masterId; }
    public LocalDateTime getStartAt() { return startAt; }
    public LocalDateTime getEndAt() { return endAt; }
    public TimeOffType getType() { return type; }
    public String getReason() { return reason; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void setMasterId(Long masterId) { this.masterId = masterId; }
    public void setStartAt(LocalDateTime startAt) { this.startAt = startAt; }
    public void setEndAt(LocalDateTime endAt) { this.endAt = endAt; }
    public void setType(TimeOffType type) { this.type = type; }
    public void setReason(String reason) { this.reason = reason; }
}
