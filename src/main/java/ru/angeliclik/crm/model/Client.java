package ru.angeliclik.crm.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "clients")
public class Client {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String fullName;

    @Column(length = 30)
    private String phone;

    @Column(length = 150)
    private String email;

    @Column(columnDefinition = "TEXT")
    private String notes;

    private String photoUrl;

    private LocalDateTime createdAt = LocalDateTime.now();

    /** Salon this client belongs to. Set by the server, never by the client request. */
    @JsonIgnore
    @Column(nullable = false)
    private Long salonId;

    private boolean deleted = false;

    public Client() {}

    public Long getId() { return id; }
    public String getFullName() { return fullName; }
    public String getPhone() { return phone; }
    public String getEmail() { return email; }
    public String getNotes() { return notes; }
    public String getPhotoUrl() { return photoUrl; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public boolean isDeleted() { return deleted; }

    @JsonIgnore
    public Long getSalonId() { return salonId; }

    public void setFullName(String fullName) { this.fullName = fullName; }
    public void setPhone(String phone) { this.phone = phone; }
    public void setEmail(String email) { this.email = email; }
    public void setNotes(String notes) { this.notes = notes; }
    public void setPhotoUrl(String photoUrl) { this.photoUrl = photoUrl; }
    public void setDeleted(boolean deleted) { this.deleted = deleted; }

    @JsonIgnore
    public void setSalonId(Long salonId) { this.salonId = salonId; }
}
