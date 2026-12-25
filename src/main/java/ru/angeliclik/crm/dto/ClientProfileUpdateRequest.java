package ru.angeliclik.crm.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

/**
 * Fields a client may edit. Null = do not change.
 * Email, when provided, goes through pending-email confirmation:
 * the primary address stays unchanged until the user clicks the link.
 */
public record ClientProfileUpdateRequest(
        @Size(min = 2, max = 100, message = "Имя должно содержать от 2 до 100 символов")
        String fullName,

        String phone,

        @Email(message = "Укажите корректный email")
        @Size(max = 150, message = "Email не должен быть длиннее 150 символов")
        String email
) {}