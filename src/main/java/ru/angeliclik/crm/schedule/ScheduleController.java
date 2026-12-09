package ru.angeliclik.crm.schedule;

import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ru.angeliclik.crm.common.AccessPolicy;
import ru.angeliclik.crm.schedule.dto.AvailabilityResponse;
import ru.angeliclik.crm.schedule.dto.ScheduleResponse;
import ru.angeliclik.crm.schedule.dto.TimeOffRequest;
import ru.angeliclik.crm.schedule.dto.TimeOffResponse;
import ru.angeliclik.crm.schedule.dto.WorkingHoursRequest;
import ru.angeliclik.crm.schedule.dto.WorkingHoursResponse;

import java.time.Clock;
import java.time.LocalDate;

/**
 * Master schedule and free slots.
 *   read schedule:     OWNER, ADMIN, and the master himself
 *   change schedule:   OWNER, ADMIN
 *   free slots:        any logged-in user (clients use it to book)
 */
@RestController
@RequestMapping("/api/masters/{masterId}")
public class ScheduleController {

    private final ScheduleService scheduleService;
    private final AccessPolicy accessPolicy;
    private final Clock clock;

    public ScheduleController(ScheduleService scheduleService, AccessPolicy accessPolicy, Clock clock) {
        this.scheduleService = scheduleService;
        this.accessPolicy = accessPolicy;
        this.clock = clock;
    }

    @GetMapping("/schedule")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'MASTER')")
    public ScheduleResponse schedule(
            @PathVariable Long masterId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            Authentication authentication
    ) {
        accessPolicy.requireStaffOrOwnMaster(authentication, masterId);
        return scheduleService.getSchedule(masterId, from != null ? from : LocalDate.now(clock));
    }

    @GetMapping("/availability")
    @PreAuthorize("isAuthenticated()")
    public AvailabilityResponse availability(
            @PathVariable Long masterId,
            @RequestParam Long serviceId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return scheduleService.availability(masterId, serviceId, date);
    }

    // ---- working hours

    @PostMapping("/working-hours")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public WorkingHoursResponse addWorkingHours(
            @PathVariable Long masterId,
            @Valid @RequestBody WorkingHoursRequest request
    ) {
        return scheduleService.addWorkingHours(masterId, request);
    }

    @PutMapping("/working-hours/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public WorkingHoursResponse updateWorkingHours(
            @PathVariable Long masterId,
            @PathVariable Long id,
            @Valid @RequestBody WorkingHoursRequest request
    ) {
        return scheduleService.updateWorkingHours(masterId, id, request);
    }

    @DeleteMapping("/working-hours/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public void deleteWorkingHours(@PathVariable Long masterId, @PathVariable Long id) {
        scheduleService.deleteWorkingHours(masterId, id);
    }

    // ---- time off

    @PostMapping("/time-off")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public TimeOffResponse addTimeOff(@PathVariable Long masterId, @Valid @RequestBody TimeOffRequest request) {
        return scheduleService.addTimeOff(masterId, request);
    }

    @PutMapping("/time-off/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public TimeOffResponse updateTimeOff(
            @PathVariable Long masterId,
            @PathVariable Long id,
            @Valid @RequestBody TimeOffRequest request
    ) {
        return scheduleService.updateTimeOff(masterId, id, request);
    }

    @DeleteMapping("/time-off/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public void deleteTimeOff(@PathVariable Long masterId, @PathVariable Long id) {
        scheduleService.deleteTimeOff(masterId, id);
    }
}
