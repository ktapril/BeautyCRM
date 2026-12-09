package ru.angeliclik.crm.catalog;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ru.angeliclik.crm.catalog.dto.MasterServiceAddRequest;
import ru.angeliclik.crm.catalog.dto.MasterServiceResponse;
import ru.angeliclik.crm.catalog.dto.MasterServiceValuesRequest;
import ru.angeliclik.crm.common.AccessPolicy;

import java.util.List;

/** Which services a master performs. Reading: staff, the master himself, clients. Changing: OWNER, ADMIN. */
@RestController
@RequestMapping("/api/masters/{masterId}/services")
public class MasterServiceController {

    private final CatalogService catalogService;
    private final AccessPolicy accessPolicy;

    public MasterServiceController(CatalogService catalogService, AccessPolicy accessPolicy) {
        this.catalogService = catalogService;
        this.accessPolicy = accessPolicy;
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public List<MasterServiceResponse> list(@PathVariable Long masterId, Authentication authentication) {
        accessPolicy.requireStaffOwnMasterOrClient(authentication, masterId);
        // clients see only active services; staff and the master see archived ones too
        return catalogService.masterServices(masterId, !accessPolicy.isStaff(authentication)
                && !hasOwnCard(authentication, masterId));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public MasterServiceResponse add(
            @PathVariable Long masterId,
            @Valid @RequestBody MasterServiceAddRequest request
    ) {
        return catalogService.addMasterService(masterId, request);
    }

    @PutMapping("/{serviceId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public MasterServiceResponse update(
            @PathVariable Long masterId,
            @PathVariable Long serviceId,
            @Valid @RequestBody MasterServiceValuesRequest request
    ) {
        return catalogService.updateMasterService(masterId, serviceId, request);
    }

    @DeleteMapping("/{serviceId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public void remove(@PathVariable Long masterId, @PathVariable Long serviceId) {
        catalogService.removeMasterService(masterId, serviceId);
    }

    private boolean hasOwnCard(Authentication authentication, Long masterId) {
        try {
            accessPolicy.requireStaffOrOwnMaster(authentication, masterId);
            return true;
        } catch (org.springframework.security.access.AccessDeniedException exception) {
            return false;
        }
    }
}
