package ru.angeliclik.crm.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "masters")
public class Master {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String fullName;

    @Column(length = 100)
    private String specialization;

    @Column(length = 30)
    private String phone;

    @Column(length = 100)
    private String email;

    /**
     * URL фотографии мастера, относительный корня приложения
     * (например, "/uploads/masters/{uuid}.jpg"). NULL означает,
     * что у мастера нет фотографии — фронтенд показывает инициалы.
     *
     * Поле добавлено в миграции V7. Образец — clients.photo_url из V1.
     */
    @Column(length = 255)
    private String photoUrl;

    /** Salon this master works in. Set by the server, never by the client request. */
    @JsonIgnore
    @Column(nullable = false)
    private Long salonId;

    private boolean deleted = false;

    private LocalDateTime createdAt = LocalDateTime.now();

    public Master() {}

    public Long getId() { return id; }
    public String getFullName() { return fullName; }
    public String getSpecialization() { return specialization; }
    public String getPhone() { return phone; }
    public String getEmail() { return email; }
    public String getPhotoUrl() { return photoUrl; }
    public boolean isDeleted() { return deleted; }
    @JsonIgnore
    public Long getSalonId() { return salonId; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void setFullName(String fullName) { this.fullName = fullName; }
    public void setSpecialization(String specialization) { this.specialization = specialization; }
    public void setPhone(String phone) { this.phone = phone; }
    public void setEmail(String email) { this.email = email; }
    public void setPhotoUrl(String photoUrl) { this.photoUrl = photoUrl; }
    public void setDeleted(boolean deleted) { this.deleted = deleted; }
    @JsonIgnore
    public void setSalonId(Long salonId) { this.salonId = salonId; }
}