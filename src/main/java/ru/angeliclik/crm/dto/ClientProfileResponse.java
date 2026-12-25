package ru.angeliclik.crm.dto;

/**
 * Profile data returned to the client cabinet.
 * Never exposes passwords, internal IDs of linked entities, or salon_id.
 */
public record ClientProfileResponse(
        Long id,
        String fullName,
        String email,
        String phone,
        String photoUrl,
        boolean emailVerified,
        /** Null when no email change is pending confirmation. */
        String pendingEmail
) {}