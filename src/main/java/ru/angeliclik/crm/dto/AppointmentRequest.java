package ru.angeliclik.crm.dto;

import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

/**
 * Create an appointment. The service is chosen from the catalog: name, price and
 * duration are taken from it (the master's personal values win) and copied into the
 * appointment. The old fields serviceName / durationMinutes are no longer accepted
 * (ignored if sent): a free-text service cannot be checked against the schedule.
 */
public class AppointmentRequest {

    private Long clientId;
    private Long masterId;
    private Long serviceId;
    private LocalDateTime startTime;

    @Size(max = 2000, message = "Примечание не должно быть длиннее 2000 символов")
    private String notes;

    public Long getClientId() { return clientId; }
    public Long getMasterId() { return masterId; }
    public Long getServiceId() { return serviceId; }
    public LocalDateTime getStartTime() { return startTime; }
    public String getNotes() { return notes; }

    public void setClientId(Long clientId) { this.clientId = clientId; }
    public void setMasterId(Long masterId) { this.masterId = masterId; }
    public void setServiceId(Long serviceId) { this.serviceId = serviceId; }
    public void setStartTime(LocalDateTime startTime) { this.startTime = startTime; }
    public void setNotes(String notes) { this.notes = notes; }
}
