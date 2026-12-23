package ru.angeliclik.crm.salon;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.angeliclik.crm.common.NotFoundException;
import ru.angeliclik.crm.salon.dto.SalonSettingsRequest;
import ru.angeliclik.crm.salon.dto.SalonSettingsResponse;

import java.util.List;
import java.util.Locale;

/**
 * Read / write the settings of the current salon.
 *
 * Only the fields a salon owner may actually change are written. active,
 * timezone, minCancelHours, id and createdAt are never touched here:
 *  - active drives SalonContext.defaultSalonId() (switching it off breaks the app),
 *  - timezone is not read by any rule yet (the Clock bean is server-wide),
 *  - minCancelHours is stored but not used until online cancellation exists.
 */
@Service
public class SalonSettingsService {

    /** Must stay in sync with chk_salons_slot_step (migration V2). */
    public static final List<Integer> ALLOWED_SLOT_STEPS = List.of(5, 10, 15, 20, 30, 60);

    private static final int MAX_LEAD_MINUTES = 1440;

    private final SalonRepository salonRepository;
    private final SalonContext salonContext;

    public SalonSettingsService(SalonRepository salonRepository, SalonContext salonContext) {
        this.salonRepository = salonRepository;
        this.salonContext = salonContext;
    }

    @Transactional(readOnly = true)
    public SalonSettingsResponse get() {
        return SalonSettingsResponse.of(current(), ALLOWED_SLOT_STEPS);
    }

    @Transactional
    public SalonSettingsResponse update(SalonSettingsRequest request) {
        Salon salon = current();
        salon.setName(requireName(request.name()));
        salon.setAddress(optionalText(request.address(), 255, "Адрес"));
        salon.setPhone(optionalPhone(request.phone()));
        salon.setEmail(optionalEmail(request.email()));
        salon.setDescription(optionalText(request.description(), 1000, "Описание"));
        salon.setSlotStepMinutes(requireStep(request.slotStepMinutes()));
        salon.setMinBookingLeadMinutes(requireLead(request.minBookingLeadMinutes()));
        return SalonSettingsResponse.of(salonRepository.save(salon), ALLOWED_SLOT_STEPS);
    }

    private Salon current() {
        return salonRepository.findById(salonContext.defaultSalonId())
                .orElseThrow(() -> new NotFoundException("Салон не найден"));
    }

    private static String requireName(String value) {
        String name = value == null ? "" : value.trim();
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Укажите название салона");
        }
        if (name.length() > 150) {
            throw new IllegalArgumentException("Название салона не должно быть длиннее 150 символов");
        }
        return name;
    }

    private static String optionalText(String value, int max, String label) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String text = value.trim();
        if (text.length() > max) {
            throw new IllegalArgumentException(label + " не должно быть длиннее " + max + " символов");
        }
        return text;
    }

    /** Salon phone may be a landline, so only the charset and length are checked. */
    private static String optionalPhone(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String phone = value.trim();
        if (phone.length() > 30) {
            throw new IllegalArgumentException("Телефон не должен быть длиннее 30 символов");
        }
        if (!phone.matches("^[+0-9()\\s-]+$")) {
            throw new IllegalArgumentException("Телефон содержит недопустимые символы");
        }
        return phone;
    }

    private static String optionalEmail(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String email = value.trim().toLowerCase(Locale.ROOT);
        if (email.length() > 150 || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$")) {
            throw new IllegalArgumentException("Укажите корректный email салона");
        }
        return email;
    }

    private static int requireStep(Integer value) {
        if (value == null || !ALLOWED_SLOT_STEPS.contains(value)) {
            throw new IllegalArgumentException("Шаг сетки записи может быть только: 5, 10, 15, 20, 30 или 60 минут");
        }
        return value;
    }

    private static int requireLead(Integer value) {
        if (value == null || value < 0 || value > MAX_LEAD_MINUTES) {
            throw new IllegalArgumentException("Минимальное время до записи: от 0 до 1440 минут");
        }
        return value;
    }
}