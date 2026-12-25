package ru.angeliclik.crm.controller;

import ru.angeliclik.crm.dto.ClientAppointmentCreateRequest;
import ru.angeliclik.crm.dto.ClientAppointmentResponse;
import ru.angeliclik.crm.dto.ClientAppointmentUpdateRequest;
import ru.angeliclik.crm.service.ClientAppointmentService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Клиентский кабинет: записи.
 *
 * Все endpoints требуют роль CLIENT.
 * clientId определяется на backend из авторизации.
 */
@RestController
@RequestMapping("/api/client-cabinet/appointments")
@PreAuthorize("hasRole('CLIENT')")
@CrossOrigin
public class ClientAppointmentController {

    private final ClientAppointmentService service;

    public ClientAppointmentController(ClientAppointmentService service) {
        this.service = service;
    }

    @GetMapping
    public List<ClientAppointmentResponse> getAppointments(Authentication authentication) {
        return service.getAppointments(authentication);
    }

    @PostMapping
    public ClientAppointmentResponse createAppointment(
            Authentication authentication,
            @Valid @RequestBody ClientAppointmentCreateRequest request
    ) {
        return service.createAppointment(authentication, request);
    }

    @PutMapping("/{id}")
    public ClientAppointmentResponse updateAppointment(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody ClientAppointmentUpdateRequest request
    ) {
        return service.updateAppointment(authentication, id, request);
    }

    @PatchMapping("/{id}/cancel")
    public void cancelAppointment(
            Authentication authentication,
            @PathVariable Long id
    ) {
        service.cancelAppointment(authentication, id);
    }
}