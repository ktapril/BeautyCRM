package ru.angeliclik.crm.salon;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * "Which salon are we working with?"
 *
 * The application is single-salon for now, so the answer is always the first
 * active salon (created by migration V2). When several salons appear, only
 * this class changes: it will take the salon from the logged-in user /
 * request instead. All code that needs a salon already goes through here.
 */
@Component
public class SalonContext {

    private final SalonRepository salonRepository;

    public SalonContext(SalonRepository salonRepository) {
        this.salonRepository = salonRepository;
    }

    @Transactional(readOnly = true)
    public Long defaultSalonId() {
        return salonRepository.findFirstByActiveTrueOrderByIdAsc()
                .map(Salon::getId)
                .orElseThrow(() -> new IllegalStateException(
                        "В системе нет активного салона. Проверьте таблицу salons."));
    }
}
