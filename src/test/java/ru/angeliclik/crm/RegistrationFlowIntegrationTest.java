package ru.angeliclik.crm;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import ru.angeliclik.crm.auth.EmailService;
import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.auth.User;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * register -> (cannot log in) -> verify e-mail -> log in -> client cabinet rules.
 * EmailService is replaced by a mock: no SMTP is needed and the test can read
 * the verification token that would have been e-mailed.
 */
class RegistrationFlowIntegrationTest extends IntegrationTestBase {

    @MockitoBean
    private EmailService emailService;

    @Test
    void fullFlow_register_verify_login() throws Exception {
        String email = uniqueEmail("reg");

        // remove everything this flow creates (user first, then its client card)
        onCleanup(() -> {
            userRepository.findByEmailIgnoreCase(email).ifPresent(u -> userRepository.deleteById(u.getId()));
        });
        onCleanup(() -> {
            List<ru.angeliclik.crm.model.Client> cards = clientRepository.findByEmailIgnoreCaseAndDeletedFalse(email);
            cards.forEach(c -> clientRepository.deleteById(c.getId()));
        });

        String body = "{\"fullName\":\"IT Registration\",\"email\":\"" + email
                + "\",\"phone\":\"+7 (900) 222-22-22\",\"password\":\"" + PASSWORD + "\"}";

        // 1. registration is public and succeeds
        Response register = postJson("/api/auth/register", null, body);
        assertEquals(201, register.status(), register.body());

        // 2. the e-mail with the verification token was "sent"
        ArgumentCaptor<String> token = ArgumentCaptor.forClass(String.class);
        Mockito.verify(emailService).sendVerificationEmail(Mockito.eq(email), token.capture());
        assertNotNull(token.getValue());

        User created = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertEquals(Role.CLIENT, created.getRole(), "self-registration always creates a CLIENT");

        // 3. cannot log in before verification
        String credentials = "{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}";
        Response early = postJson("/api/auth/login", null, credentials);
        assertEquals(400, early.status(), early.body());
        assertTrue(early.body().contains("подтвердите email"), early.body());

        // 4. a wrong token is rejected, the right one is accepted (and is single-use)
        assertEquals(400, get("/api/auth/verify-email?token=wrong", null).status());
        Response verify = get("/api/auth/verify-email?token=" + token.getValue(), null);
        assertEquals(200, verify.status(), verify.body());
        assertEquals(400, get("/api/auth/verify-email?token=" + token.getValue(), null).status(),
                "token must be single-use");

        // 5. now login works and a client card was created and linked
        Response login = postJson("/api/auth/login", null, credentials);
        assertEquals(200, login.status(), login.body());
        assertTrue(login.body().contains("\"role\":\"CLIENT\""), login.body());

        List<ru.angeliclik.crm.model.Client> cards = clientRepository.findByEmailIgnoreCaseAndDeletedFalse(email);
        assertEquals(1, cards.size(), "exactly one client card must exist for the new user");
        assertEquals(salonContext.defaultSalonId(), cards.get(0).getSalonId(), "card belongs to the default salon");

        // 6. the new CLIENT has no access to back-office endpoints
        String clientToken = login.body().replaceAll("(?s).*\"token\"\\s*:\\s*\"([^\"]+)\".*", "$1");
        assertEquals(403, get("/api/clients", clientToken).status());
        assertEquals(403, get("/api/appointments/my", clientToken).status());
    }

    @Test
    void invalidRegistration_isRejected_withReadableMessage() throws Exception {
        Response empty = postJson("/api/auth/register", null, "{}");
        assertEquals(400, empty.status(), empty.body());
        assertTrue(empty.body().contains("message"), empty.body());

        Response weak = postJson("/api/auth/register", null,
                "{\"fullName\":\"IT\",\"email\":\"" + uniqueEmail("weak")
                        + "\",\"phone\":\"+7 (900) 222-22-22\",\"password\":\"short\"}");
        assertEquals(400, weak.status(), weak.body());
        assertTrue(weak.body().contains("Пароль должен содержать"), weak.body());
    }

    @Test
    void duplicateEmail_isRejected() throws Exception {
        User existing = createUser(Role.CLIENT);

        Response response = postJson("/api/auth/register", null,
                "{\"fullName\":\"IT Dup\",\"email\":\"" + existing.getEmail()
                        + "\",\"phone\":\"+7 (900) 222-22-22\",\"password\":\"" + PASSWORD + "\"}");

        assertEquals(400, response.status(), response.body());
        assertTrue(response.body().contains("уже зарегистрирован"), response.body());
    }
}
