package ru.angeliclik.crm.schedule;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WorkingHoursRepository extends JpaRepository<WorkingHours, Long> {

    List<WorkingHours> findByMasterIdOrderByWeekdayAscStartTimeAsc(Long masterId);

    List<WorkingHours> findByMasterIdAndWeekdayOrderByStartTimeAsc(Long masterId, int weekday);

    Optional<WorkingHours> findByIdAndMasterId(Long id, Long masterId);
}
