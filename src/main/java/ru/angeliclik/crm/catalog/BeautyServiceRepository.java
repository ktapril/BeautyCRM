package ru.angeliclik.crm.catalog;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BeautyServiceRepository extends JpaRepository<BeautyService, Long> {

    List<BeautyService> findBySalonIdAndActiveTrueOrderBySortOrderAscNameAsc(Long salonId);

    List<BeautyService> findBySalonIdOrderBySortOrderAscNameAsc(Long salonId);

    Optional<BeautyService> findByIdAndActiveTrue(Long id);

    boolean existsBySalonIdAndNameIgnoreCase(Long salonId, String name);

    boolean existsBySalonIdAndNameIgnoreCaseAndIdNot(Long salonId, String name, Long id);
}
