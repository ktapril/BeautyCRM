package ru.angeliclik.crm.catalog;

import jakarta.persistence.*;

import java.math.BigDecimal;

/**
 * "Master X performs service Y" (table master_services), optionally with a
 * personal price and/or duration (e.g. a senior master is more expensive).
 * Effective price    = customPrice            if set, else service.price
 * Effective duration = customDurationMinutes  if set, else service.durationMinutes
 */
@Entity
@Table(name = "master_services")
public class MasterServiceLink {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long masterId;

    @Column(nullable = false)
    private Long serviceId;

    @Column(precision = 10, scale = 2)
    private BigDecimal customPrice;

    private Integer customDurationMinutes;

    public MasterServiceLink() {}

    public Long getId() { return id; }
    public Long getMasterId() { return masterId; }
    public Long getServiceId() { return serviceId; }
    public BigDecimal getCustomPrice() { return customPrice; }
    public Integer getCustomDurationMinutes() { return customDurationMinutes; }

    public void setMasterId(Long masterId) { this.masterId = masterId; }
    public void setServiceId(Long serviceId) { this.serviceId = serviceId; }
    public void setCustomPrice(BigDecimal customPrice) { this.customPrice = customPrice; }
    public void setCustomDurationMinutes(Integer customDurationMinutes) { this.customDurationMinutes = customDurationMinutes; }
}
