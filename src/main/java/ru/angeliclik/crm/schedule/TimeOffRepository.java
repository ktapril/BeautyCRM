package ru.angeliclik.crm.schedule;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface TimeOffRepository extends JpaRepository<TimeOff, Long> {

    /** Time-off periods of a master that intersect [from, to). */
    List<TimeOff> findByMasterIdAndStartAtLessThanAndEndAtGreaterThanOrderByStartAtAsc(
            Long masterId, LocalDateTime to, LocalDateTime from);

    /** Time-off periods of a master that end after {@code from} (current and future ones). */
    List<TimeOff> findByMasterIdAndEndAtGreaterThanOrderByStartAtAsc(Long masterId, LocalDateTime from);

    Optional<TimeOff> findByIdAndMasterId(Long id, Long masterId);
}
