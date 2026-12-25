package ru.angeliclik.crm.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface EmailVerificationTokenRepository extends JpaRepository<EmailVerificationToken, Long> {

    Optional<EmailVerificationToken> findByToken(String token);

    /**
     * At most one pending token per user (UNIQUE on user_id in the table).
     * Used to replace an older confirmation link when the user requests
     * another email change before clicking the previous one.
     */
    Optional<EmailVerificationToken> findByUser(User user);
}