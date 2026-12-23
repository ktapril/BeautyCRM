package ru.angeliclik.crm.repository;

import ru.angeliclik.crm.model.Appointment;
import ru.angeliclik.crm.model.AppointmentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    List<Appointment> findByMaster_IdOrderByStartTimeAsc(Long masterId);

    List<Appointment> findByMaster_IdAndStartTimeBetween(
            Long masterId,
            LocalDateTime from,
            LocalDateTime to
    );

    List<Appointment> findByClient_Id(Long clientId);

    /**
     * Is there an appointment of this master (in any status except {@code excluded})
     * that overlaps the period [start, end)?
     * Overlap rule: existing.start < newEnd AND existing.end > newStart.
     */
    boolean existsByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNot(
            Long masterId,
            LocalDateTime end,
            LocalDateTime start,
            AppointmentStatus excluded
    );

    /** Same overlap check, but ignores the appointment being edited (no self-conflict). */
    boolean existsByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNotAndIdNot(
            Long masterId,
            LocalDateTime end,
            LocalDateTime start,
            AppointmentStatus excluded,
            Long id
    );

    /** Appointments of the master (except {@code excluded} status) that overlap [start, end). */
    List<Appointment> findByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNot(
            Long masterId,
            LocalDateTime end,
            LocalDateTime start,
            AppointmentStatus excluded
    );

    /** Upcoming (not yet finished) appointments of the master, except {@code excluded} status. */
    List<Appointment> findByMaster_IdAndEndTimeGreaterThanAndStatusNotOrderByStartTimeAsc(
            Long masterId,
            LocalDateTime from,
            AppointmentStatus excluded
    );

    boolean existsByServiceId(Long serviceId);
}