package ru.angeliclik.crm.auth.dto;

/**
 * Ответ при успешной авторизации.
 *
 * - masterId: идентификатор карточки мастера (только для роли MASTER, иначе null).
 * - avatarUrl: URL фотографии профиля. Заполняется для MASTER и CLIENT из связанной
 *              карточки. Для OWNER и ADMIN всегда null (фронтенд покажет инициалы).
 */
public record AuthResponse(
    String token,
    Long id,
    String fullName,
    String email,
    String role,
    Long masterId,
    String avatarUrl
) {}
