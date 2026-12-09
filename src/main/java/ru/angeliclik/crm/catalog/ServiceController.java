package ru.angeliclik.crm.catalog;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ru.angeliclik.crm.catalog.dto.ServiceMasterResponse;
import ru.angeliclik.crm.catalog.dto.ServiceRequest;
import ru.angeliclik.crm.catalog.dto.ServiceResponse;
import ru.angeliclik.crm.catalog.dto.ServiceStatusRequest;
import ru.angeliclik.crm.common.AccessPolicy;

import java.util.List;

/**
 * Service catalog. Everybody who is logged in may read ACTIVE services (needed
 * for online booking); only OWNER and ADMIN see archived services and change data.
 */
@RestController
@RequestMapping("/api/services")
public class ServiceController {

    private final CatalogService catalogService;
    private final AccessPolicy accessPolicy;

    public ServiceController(CatalogService catalogService, AccessPolicy accessPolicy) {
        this.catalogService = catalogService;
        this.accessPolicy = accessPolicy;
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public List<ServiceResponse> list(
            @RequestParam(defaultValue = "false") boolean includeInactive,
            Authentication authentication
    ) {
        return catalogService.list(includeInactive && accessPolicy.isStaff(authentication));
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ServiceResponse get(@PathVariable Long id, Authentication authentication) {
        return catalogService.get(id, accessPolicy.isStaff(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ServiceResponse create(@Valid @RequestBody ServiceRequest request) {
        return catalogService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ServiceResponse update(@PathVariable Long id, @Valid @RequestBody ServiceRequest request) {
        return catalogService.update(id, request);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ServiceResponse setStatus(@PathVariable Long id, @Valid @RequestBody ServiceStatusRequest request) {
        return catalogService.setActive(id, request.active());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public void delete(@PathVariable Long id) {
        catalogService.delete(id);
    }

    /** Masters who perform the service (no contact data). */
    @GetMapping("/{id}/masters")
    @PreAuthorize("isAuthenticated()")
    public List<ServiceMasterResponse> masters(@PathVariable Long id, Authentication authentication) {
        return catalogService.serviceMasters(id, accessPolicy.isStaff(authentication));
    }
}
