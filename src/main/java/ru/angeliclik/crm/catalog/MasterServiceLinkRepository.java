package ru.angeliclik.crm.catalog;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MasterServiceLinkRepository extends JpaRepository<MasterServiceLink, Long> {

    List<MasterServiceLink> findByMasterId(Long masterId);

    List<MasterServiceLink> findByServiceId(Long serviceId);

    Optional<MasterServiceLink> findByMasterIdAndServiceId(Long masterId, Long serviceId);

    boolean existsByMasterIdAndServiceId(Long masterId, Long serviceId);
}
