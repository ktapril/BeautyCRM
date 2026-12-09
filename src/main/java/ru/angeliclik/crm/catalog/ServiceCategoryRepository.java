package ru.angeliclik.crm.catalog;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ServiceCategoryRepository extends JpaRepository<ServiceCategory, Long> {

    List<ServiceCategory> findBySalonIdAndActiveTrueOrderBySortOrderAscNameAsc(Long salonId);
}
