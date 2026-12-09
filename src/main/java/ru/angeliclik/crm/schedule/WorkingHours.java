package ru.angeliclik.crm.schedule;

import jakarta.persistence.*;

import java.time.DayOfWeek;
import java.time.LocalTime;

/**
 * Weekly template of a master: one row = one working interval on a weekday.
 * Two rows on the same weekday (09:00-13:00 and 14:00-18:00) mean a regular
 * break 13:00-14:00. No rows for a weekday = the master does not work.
 */
@Entity
@Table(name = "working_hours")
public class WorkingHours {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long masterId;

    /** ISO weekday: 1 = Monday ... 7 = Sunday (DayOfWeek.getValue()). */
    @Column(nullable = false)
    private int weekday;

    @Column(nullable = false)
    private LocalTime startTime;

    @Column(nullable = false)
    private LocalTime endTime;

    public WorkingHours() {}

    public Long getId() { return id; }
    public Long getMasterId() { return masterId; }
    public int getWeekday() { return weekday; }
    public LocalTime getStartTime() { return startTime; }
    public LocalTime getEndTime() { return endTime; }

    public DayOfWeek dayOfWeek() { return DayOfWeek.of(weekday); }

    public void setMasterId(Long masterId) { this.masterId = masterId; }
    public void setWeekday(int weekday) { this.weekday = weekday; }
    public void setStartTime(LocalTime startTime) { this.startTime = startTime; }
    public void setEndTime(LocalTime endTime) { this.endTime = endTime; }
}
