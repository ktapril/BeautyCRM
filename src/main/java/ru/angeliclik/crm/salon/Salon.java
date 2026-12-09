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

    @Column(nullable = false, length = 50)
    private String timezone = "Europe/Moscow";

    /** Step of the booking grid in minutes (15, 30, 60 ...). */
    @Column(nullable = false)
    private int slotStepMinutes = 30;

    /** A client may cancel online no later than N hours before the visit. */
    @Column(nullable = false)
    private int minCancelHours = 24;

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
    public String getTimezone() { return timezone; }
    public int getSlotStepMinutes() { return slotStepMinutes; }
    public int getMinCancelHours() { return minCancelHours; }
    public boolean isActive() { return active; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void setName(String name) { this.name = name; }
    public void setAddress(String address) { this.address = address; }
    public void setPhone(String phone) { this.phone = phone; }
    public void setEmail(String email) { this.email = email; }
    public void setTimezone(String timezone) { this.timezone = timezone; }
    public void setSlotStepMinutes(int slotStepMinutes) { this.slotStepMinutes = slotStepMinutes; }
    public void setMinCancelHours(int minCancelHours) { this.minCancelHours = minCancelHours; }
    public void setActive(boolean active) { this.active = active; }
}
