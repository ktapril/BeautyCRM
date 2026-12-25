package ru.angeliclik.crm.repository;

import ru.angeliclik.crm.model.Appointment;
import ru.angeliclik.crm.model.AppointmentStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    List<Appointment> findByMaster_IdOrderByStartTimeAsc(Long masterId);

    List<Appointment> findByMaster_IdAndStartTimeBetween(
            Long masterId,
            LocalDateTime from,
            LocalDateTime to
    );

    List<Appointment> findByClient_Id(Long clientId);

    boolean existsByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNot(
            Long masterId,
            LocalDateTime end,
            LocalDateTime start,
            AppointmentStatus excluded
    );

    boolean existsByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNotAndIdNot(
            Long masterId,
            LocalDateTime end,
            LocalDateTime start,
            AppointmentStatus excluded,
            Long id
    );

    List<Appointment> findByMaster_IdAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNot(
            Long masterId,
            LocalDateTime end,
            LocalDateTime start,
            AppointmentStatus excluded
    );

    List<Appointment> findByMaster_IdAndEndTimeGreaterThanAndStatusNotOrderByStartTimeAsc(
            Long masterId,
            LocalDateTime from,
            AppointmentStatus excluded
    );

    boolean existsByServiceId(Long serviceId);

    /**
     * Загружает запись с пессимистической блокировкой строки (SELECT ... FOR UPDATE).
     * Используется при смене статуса, чтобы исключить гонку между параллельными
     * запросами на одну и ту же запись.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Appointment a where a.id = :id")
    Optional<Appointment> findByIdForUpdate(@Param("id") Long id);
}