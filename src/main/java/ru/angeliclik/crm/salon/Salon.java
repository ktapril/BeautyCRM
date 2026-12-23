package ru.angeliclik.crm.salon;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "salons")
public class Salon {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 255)
    private String address;

    @Column(length = 30)
    private String phone;

    @Column(length = 150)
    private String email;

    /** Public "about the salon" text shown in the profile block (migration V6). */
    @Column(length = 1000)
    private String description;

    @Column(nullable = false, length = 50)
    private String timezone = "Europe/Moscow";

    /** Step of the booking grid in minutes. Allowed: 5, 10, 15, 20, 30, 60 (chk_salons_slot_step). */
    @Column(nullable = false)
    private int slotStepMinutes = 30;

    /** A client may cancel online no later than N hours before the visit. */
    @Column(nullable = false)
    private int minCancelHours = 24;

    /**
     * How long before a visit a NEW start time may be chosen (migration V6).
     * 0 keeps the original rule "any future minute". Enforced when an appointment
     * is created and when its start time is moved; editing other fields of an
     * existing appointment is allowed even inside this window.
     */
    @Column(nullable = false)
    private int minBookingLeadMinutes = 0;

    @Column(nullable = false)
    private boolean active = true;

    @Column(nullable = false, insertable = false, updatable = false)
    private LocalDateTime createdAt;

    public Salon() {}

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getAddress() { return address; }
    public String getPhone() { return phone; }
    public String getEmail() { return email; }
    public String getDescription() { return description; }
    public String getTimezone() { return timezone; }
    public int getSlotStepMinutes() { return slotStepMinutes; }
    public int getMinCancelHours() { return minCancelHours; }
    public int getMinBookingLeadMinutes() { return minBookingLeadMinutes; }
    public boolean isActive() { return active; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void setName(String name) { this.name = name; }
    public void setAddress(String address) { this.address = address; }
    public void setPhone(String phone) { this.phone = phone; }
    public void setEmail(String email) { this.email = email; }
    public void setDescription(String description) { this.description = description; }
    public void setTimezone(String timezone) { this.timezone = timezone; }
    public void setSlotStepMinutes(int slotStepMinutes) { this.slotStepMinutes = slotStepMinutes; }
    public void setMinCancelHours(int minCancelHours) { this.minCancelHours = minCancelHours; }
    public void setMinBookingLeadMinutes(int minBookingLeadMinutes) { this.minBookingLeadMinutes = minBookingLeadMinutes; }
    public void setActive(boolean active) { this.active = active; }
}