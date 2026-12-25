package ru.angeliclik.crm.controller;

import ru.angeliclik.crm.dto.ClientProfileResponse;
import ru.angeliclik.crm.dto.ClientProfileUpdateRequest;
import ru.angeliclik.crm.service.ClientProfileService;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

/**
 * Client cabinet: profile and photo.
 *
 * All endpoints require the CLIENT role. The client id is resolved from
 * the authenticated user on the server; it is never accepted from the
 * request body or path, so a client cannot read or modify another
 * client's data.
 */
@RestController
@RequestMapping("/api/client-cabinet")
@PreAuthorize("hasRole('CLIENT')")
@CrossOrigin
public class ClientProfileController {

    private final ClientProfileService service;

    public ClientProfileController(ClientProfileService service) {
        this.service = service;
    }

    @GetMapping("/profile")
    public ClientProfileResponse getProfile(Authentication authentication) {
        return service.getProfile(authentication);
    }

    @PutMapping("/profile")
    public ClientProfileResponse updateProfile(
            Authentication authentication,
            @Valid @RequestBody ClientProfileUpdateRequest request
    ) {
        return service.updateProfile(authentication, request);
    }

    @PostMapping(value = "/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ClientProfileResponse uploadPhoto(
            Authentication authentication,
            @RequestParam("file") MultipartFile file
    ) throws IOException {
        return service.uploadPhoto(authentication, file);
    }

    @DeleteMapping("/photo")
    public ClientProfileResponse deletePhoto(Authentication authentication) {
        return service.deletePhoto(authentication);
    }
}