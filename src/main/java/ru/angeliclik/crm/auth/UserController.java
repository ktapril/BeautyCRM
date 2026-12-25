package ru.angeliclik.crm.auth;

import ru.angeliclik.crm.auth.dto.UserPhotoResponse;
import ru.angeliclik.crm.service.FileStorageService;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/users/me")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
public class UserController {

    private final UserService userService;
    private final FileStorageService fileStorageService;
    private final UserRepository userRepository;

    public UserController(UserService userService, FileStorageService fileStorageService, UserRepository userRepository) {
        this.userService = userService;
        this.fileStorageService = fileStorageService;
        this.userRepository = userRepository;
    }

    private Long getCurrentUserId(Authentication authentication) {
        return userRepository.findByEmailIgnoreCase(authentication.getName())
            .map(User::getId)
            .orElseThrow(() -> new RuntimeException("Пользователь не найден"));
    }

    @PostMapping(value = "/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UserPhotoResponse uploadPhoto(Authentication authentication, @RequestParam("file") MultipartFile file) {
        Long userId = getCurrentUserId(authentication);
        String savedUrl = null;
        try {
            savedUrl = fileStorageService.saveUserPhoto(file);
            return userService.updatePhoto(userId, savedUrl);
        } catch (Exception e) {
            if (savedUrl != null) {
                fileStorageService.deleteUserPhotoByUrl(savedUrl);
            }
            if (e instanceof RuntimeException) {
                throw (RuntimeException) e;
            }
            throw new RuntimeException("Ошибка при загрузке фотографии: " + e.getMessage(), e);
        }
    }

    @DeleteMapping("/photo")
    public UserPhotoResponse deletePhoto(Authentication authentication) {
        Long userId = getCurrentUserId(authentication);
        return userService.deletePhoto(userId);
    }
}