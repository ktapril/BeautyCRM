package ru.angeliclik.crm.repository;

import jakarta.persistence.LockModeType;
import ru.angeliclik.crm.model.Master;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MasterRepository extends JpaRepository<Master, Long> {
    List<Master> findByDeletedFalse();
    Optional<Master> findByIdAndDeletedFalse(Long id);

    /**
     * Loads the master and locks the row (SELECT ... FOR UPDATE) until the end
     * of the transaction. Used when booking: bookings of the SAME master are
     * processed one after another, bookings of different masters do not wait
     * for each other. Must be called inside a transaction.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from Master m where m.id = :id and m.deleted = false")
    Optional<Master> findByIdForUpdate(@Param("id") Long id);
}
