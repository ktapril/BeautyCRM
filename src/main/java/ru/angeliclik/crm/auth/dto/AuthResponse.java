package ru.angeliclik.crm.auth.dto;

/** masterId: the master card of a MASTER account (null for other roles). */
public record AuthResponse(
    String token,
    Long id,
    String fullName,
    String email,
    String role,
    Long masterId
) {}
