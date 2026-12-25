package ru.angeliclik.crm.service;

import ru.angeliclik.crm.auth.EmailVerificationToken;
import ru.angeliclik.crm.auth.EmailVerificationTokenRepository;
import ru.angeliclik.crm.auth.EmailService;
import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.auth.User;
import ru.angeliclik.crm.auth.UserRepository;
import ru.angeliclik.crm.dto.ClientProfileResponse;
import ru.angeliclik.crm.dto.ClientProfileUpdateRequest;
import ru.angeliclik.crm.model.Client;
import ru.angeliclik.crm.repository.ClientRepository;
import ru.angeliclik.crm.salon.SalonContext;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.UUID;

/**
 * Client cabinet: profile read/update and photo management.
 *
 * All operations resolve the client from the authenticated user —
 * the client id is NEVER taken from the request body. This prevents
 * a client from reading or modifying another client's data.
 */
@Service
public class ClientProfileService {

    private final UserRepository userRepository;
    private final ClientRepository clientRepository;
    private final EmailVerificationTokenRepository tokenRepository;
    private final EmailService emailService;
    private final FileStorageService fileStorageService;
    private final SalonContext salonContext;

    public ClientProfileService(
            UserRepository userRepository,
            ClientRepository clientRepository,
            EmailVerificationTokenRepository tokenRepository,
            EmailService emailService,
            FileStorageService fileStorageService,
            SalonContext salonContext
    ) {
        this.userRepository = userRepository;
        this.clientRepository = clientRepository;
        this.tokenRepository = tokenRepository;
        this.emailService = emailService;
        this.fileStorageService = fileStorageService;
        this.salonContext = salonContext;
    }

    /**
     * Resolve the current client from the authenticated user.
     * Rejects: unknown user, non-CLIENT role, missing/deleted client card,
     * card belonging to a different salon.
     */
    private Client resolveClient(Authentication authentication) {
        User user = userRepository.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Пользователь не найден"));

        if (user.getRole() != Role.CLIENT) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Доступ разрешён только клиентам");
        }

        Client client = user.getClient();
        if (client == null || client.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Карточка клиента не привязана или удалена");
        }

        if (!client.getSalonId().equals(salonContext.defaultSalonId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Клиент относится к другому салону");
        }

        return client;
    }

    private User findUserByClient(Client client) {
        return userRepository.findByClientId(client.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "Учётная запись клиента не найдена"));
    }

    @Transactional(readOnly = true)
    public ClientProfileResponse getProfile(Authentication authentication) {
        Client client = resolveClient(authentication);
        User user = findUserByClient(client);
        return toResponse(user, client);
    }

    @Transactional
    public ClientProfileResponse updateProfile(
            Authentication authentication,
            ClientProfileUpdateRequest request
    ) {
        Client client = resolveClient(authentication);
        User user = findUserByClient(client);

        if (request.fullName() != null) {
            String fullName = validateName(request.fullName());
            client.setFullName(fullName);
            user.setFullName(fullName);
        }

        if (request.phone() != null) {
            String phone = normalizePhone(request.phone());
            client.setPhone(phone);
            user.setPhone(phone);
        }

        if (request.email() != null) {
            String newEmail = normalizeEmail(request.email());

            // No-op if the address is already the primary one.
            if (!newEmail.equalsIgnoreCase(user.getEmail())) {
                if (userRepository.existsByEmailIgnoreCase(newEmail)) {
                    throw new IllegalArgumentException(
                            "Этот email уже используется другим аккаунтом");
                }
                // Write to pending; primary email stays unchanged until
                // the user clicks the confirmation link.
                user.setPendingEmail(newEmail);

                // Replace any older pending confirmation token for this user
                // (table has UNIQUE on user_id, so we must delete first).
                tokenRepository.findByUser(user).ifPresent(tokenRepository::delete);

                String token = UUID.randomUUID().toString();
                tokenRepository.save(new EmailVerificationToken(
                        token, user, LocalDateTime.now().plusHours(24)));
                emailService.sendEmailChangeEmail(newEmail, token);
            }
        }

        userRepository.save(user);
        clientRepository.save(client);

        return toResponse(user, client);
    }

    /**
     * Upload / replace the client photo.
     *
     * Order of operations (important for safety):
     *   1. Save the new file to disk -> newUrl
     *   2. Update the database (client.photoUrl = newUrl)
     *   3. On success: delete the OLD file (if any)
     *   4. On DB failure: delete the NEW file, keep the old one untouched
     *
     * This guarantees the database never points to a missing file, and a
     * failed upload never removes the previously working photo.
     */
    @Transactional
    public ClientProfileResponse uploadPhoto(
            Authentication authentication,
            MultipartFile file
    ) throws IOException {
        Client client = resolveClient(authentication);
        User user = findUserByClient(client);

        String oldPhotoUrl = client.getPhotoUrl();
        String newPhotoUrl = null;

        try {
            newPhotoUrl = fileStorageService.saveClientPhoto(file);
            client.setPhotoUrl(newPhotoUrl);
            clientRepository.save(client);

            // New photo is safely stored; remove the old one.
            if (oldPhotoUrl != null) {
                fileStorageService.deleteFileByUrl(oldPhotoUrl);
            }
        } catch (Exception exception) {
            // DB (or any other) failure after the file was written:
            // remove the orphaned new file so the disk stays clean.
            if (newPhotoUrl != null) {
                fileStorageService.deleteFileByUrl(newPhotoUrl);
            }
            if (exception instanceof RuntimeException re) {
                throw re;
            }
            throw new RuntimeException("Ошибка при загрузке фотографии: " + exception.getMessage(), exception);
        }

        return toResponse(user, client);
    }

    /**
     * Remove the client photo.
     *
     * Order:
     *   1. Update the database (client.photoUrl = null)
     *   2. On success: delete the old file
     *   3. On DB failure: keep the old file (database still references it)
     */
    @Transactional
    public ClientProfileResponse deletePhoto(Authentication authentication) {
        Client client = resolveClient(authentication);
        User user = findUserByClient(client);

        String oldPhotoUrl = client.getPhotoUrl();
        if (oldPhotoUrl == null) {
            return toResponse(user, client);
        }

        client.setPhotoUrl(null);
        clientRepository.save(client);

        fileStorageService.deleteFileByUrl(oldPhotoUrl);

        return toResponse(user, client);
    }

    // ---------------------------------------------------------- helpers

    private static ClientProfileResponse toResponse(User user, Client client) {
        return new ClientProfileResponse(
                client.getId(),
                client.getFullName(),
                user.getEmail(),
                client.getPhone(),
                client.getPhotoUrl(),
                user.isEmailVerified(),
                user.getPendingEmail()
        );
    }

    private static String validateName(String name) {
        if (name == null || name.isBlank() || name.trim().length() > 100) {
            throw new IllegalArgumentException("Имя должно содержать от 1 до 100 символов");
        }
        return name.trim();
    }

    private static String normalizePhone(String phone) {
        if (phone == null || phone.isBlank()) {
            throw new IllegalArgumentException("Укажите номер телефона");
        }
        String value = phone.trim();
        if (!value.matches("^[+0-9()\\s-]+$")) {
            throw new IllegalArgumentException("Телефон содержит недопустимые символы");
        }
        String digits = value.replaceAll("\\D", "");
        if (digits.length() == 10) {
            digits = "7" + digits;
        } else if (digits.length() == 11 && digits.startsWith("8")) {
            digits = "7" + digits.substring(1);
        }
        if (digits.length() != 11 || !digits.startsWith("7")) {
            throw new IllegalArgumentException("Телефон должен быть в формате +7 (999) 123-45-67");
        }
        return "+7 (" + digits.substring(1, 4) + ") "
                + digits.substring(4, 7) + "-"
                + digits.substring(7, 9) + "-"
                + digits.substring(9, 11);
    }

    private static String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Укажите email");
        }
        String value = email.trim().toLowerCase(Locale.ROOT);
        if (value.length() > 150
                || !value.matches("^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\\.[A-Za-z]{2,}$")) {
            throw new IllegalArgumentException("Укажите корректный email");
        }
        return value;
    }
}