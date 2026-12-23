package ru.angeliclik.crm.repository;

import ru.angeliclik.crm.model.Client;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ClientRepository extends JpaRepository<Client, Long> {

    List<Client> findByDeletedFalse();

    List<Client> findByDeletedFalse(Pageable pageable);

    List<Client> findByEmailIgnoreCaseAndDeletedFalse(String email);

    List<Client> findByDeletedFalseAndFullNameContainingIgnoreCase(String fullName, Pageable pageable);

    /**
     * Поиск по имени ИЛИ по телефону. Вызывается только когда в запросе есть цифры,
     * поэтому digits никогда не пустой. Из номера в БД убираются пробелы, дефисы,
     * скобки, плюс и точки — сравниваются только цифры. Сортировка из Pageable.
     */
    @Query("""
            SELECT c FROM Client c
            WHERE c.deleted = false
              AND (
                    LOWER(c.fullName) LIKE LOWER(CONCAT('%', :query, '%'))
                 OR REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(c.phone, ' ', ''), '-', ''), '(', ''), ')', ''), '+', ''), '.', '')
                    LIKE CONCAT('%', :digits, '%')
              )
            """)
    List<Client> searchByNameOrPhone(@Param("query") String query, @Param("digits") String digits, Pageable pageable);
}