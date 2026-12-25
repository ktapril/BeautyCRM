package ru.angeliclik.crm.auth;

import ru.angeliclik.crm.auth.dto.UserPhotoResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional
    public UserPhotoResponse updatePhoto(Long userId, String photoUrl) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new RuntimeException("Пользователь не найден"));
        user.setPhotoUrl(photoUrl);
        userRepository.save(user);
        return new UserPhotoResponse(user.getId(), user.getPhotoUrl());
    }

    @Transactional
    public UserPhotoResponse deletePhoto(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new RuntimeException("Пользователь не найден"));
        user.setPhotoUrl(null);
        userRepository.save(user);
        return new UserPhotoResponse(user.getId(), null);
    }
}