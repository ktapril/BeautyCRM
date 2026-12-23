package ru.angeliclik.crm.salon;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.angeliclik.crm.salon.dto.SalonSettingsRequest;
import ru.angeliclik.crm.salon.dto.SalonSettingsResponse;

/**
 * Salon settings. Reading: OWNER and ADMIN. Changing: OWNER only
 * (same split as staff management).
 */
@RestController
@RequestMapping("/api/salon/settings")
@CrossOrigin
public class SalonSettingsController {

    private final SalonSettingsService service;

    public SalonSettingsController(SalonSettingsService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public SalonSettingsResponse get() {
        return service.get();
    }

    @PutMapping
    @PreAuthorize("hasRole('OWNER')")
    public SalonSettingsResponse update(@Valid @RequestBody SalonSettingsRequest request) {
        return service.update(request);
    }
}