package ru.angeliclik.crm.model;

import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "appointments")
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "client_id", nullable = false)
    private Client client;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "master_id", nullable = false)
    private Master master;

    /** Catalog service; NULL for appointments created before the catalog existed. */
    private Long serviceId;

    /** Service name AT BOOKING TIME (a copy, not a live link). */
    @Column(nullable = false, length = 150)
    private String serviceName;

    /** Price AT BOOKING TIME. NULL = unknown (legacy appointments). */
    @Column(precision = 10, scale = 2)
    private BigDecimal price;

    /** Duration AT BOOKING TIME, in minutes. */
    @Column(nullable = false)
    private Integer durationMinutes;

    @Column(nullable = false)
    private LocalDateTime startTime;

    @Column(nullable = false)
    private LocalDateTime endTime;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private AppointmentStatus status = AppointmentStatus.SCHEDULED;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(nullable = false, insertable = false, updatable = false)
    private LocalDateTime createdAt;

    public Appointment() {}

    public Long getId() { return id; }

    @JsonIgnore
    public Client getClient() { return client; }

    @JsonIgnore
    public Master getMaster() { return master; }

    public Long getClientId() {
        return client != null ? client.getId() : null;
    }

    public Long getMasterId() {
        return master != null ? master.getId() : null;
    }

    public Long getServiceId() { return serviceId; }
    public String getServiceName() { return serviceName; }
    public BigDecimal getPrice() { return price; }
    public Integer getDurationMinutes() { return durationMinutes; }
    public LocalDateTime getStartTime() { return startTime; }
    public LocalDateTime getEndTime() { return endTime; }
    public AppointmentStatus getStatus() { return status; }
    public String getNotes() { return notes; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void setClient(Client client) { this.client = client; }
    public void setMaster(Master master) { this.master = master; }
    public void setServiceId(Long serviceId) { this.serviceId = serviceId; }
    public void setServiceName(String serviceName) { this.serviceName = serviceName; }
    public void setPrice(BigDecimal price) { this.price = price; }
    public void setDurationMinutes(Integer durationMinutes) { this.durationMinutes = durationMinutes; }
    public void setStartTime(LocalDateTime startTime) { this.startTime = startTime; }
    public void setEndTime(LocalDateTime endTime) { this.endTime = endTime; }
    public void setStatus(AppointmentStatus status) { this.status = status; }
    public void setNotes(String notes) { this.notes = notes; }
}