package ru.angeliclik.crm;

import org.junit.jupiter.api.Test;
import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.auth.User;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Authentication, error handling and role separation, over real HTTP.
 *
 *   no / bad token            -> 401
 *   logged in, role forbidden -> 403   (NOT 409)
 *   application errors        -> their own 4xx/5xx   (NOT a masked 403)
 */
class SecurityIntegrationTest extends IntegrationTestBase {

    // ---------------------------------------------- the reported 403 problem

    @Test
    void loginWithEmptyJson_is400_notMasked403() throws Exception {
        Response response = postJson("/api/auth/login", null, "{}");

        assertEquals(400, response.status(), "empty JSON must be a validation error: " + response.body());
        assertTrue(response.body().contains("message"), "body: " + response.body());
    }

    @Test
    void loginWithMalformedJson_is400() throws Exception {
        Response response = postJson("/api/auth/login", null, "{email:broken");

        assertEquals(400, response.status(), response.body());
    }

    @Test
    void loginWithoutContentType_is415() throws Exception {
        Response response = call("POST", "/api/auth/login", null, "{}", null);

        assertEquals(415, response.status(), response.body());
    }

    @Test
    void loginWithWrongPassword_is400_withMessage() throws Exception {
        User owner = createUser(Role.OWNER);

        Response response = postJson("/api/auth/login", null,
                "{\"email\":\"" + owner.getEmail() + "\",\"password\":\"wrong-password\"}");

        assertEquals(400, response.status(), response.body());
        assertTrue(response.body().contains("Неверный email или пароль"), response.body());
    }

    @Test
    void unknownUrl_isReal404_whenLoggedIn_and401_whenAnonymous() throws Exception {
        User owner = createUser(Role.OWNER);

        assertEquals(404, get("/api/no-such-endpoint", tokenFor(owner)).status());
        assertEquals(401, get("/api/no-such-endpoint", null).status());
    }

    // ------------------------------------------------------------ public area

    @Test
    void authEndpoints_arePublic_noJwtNeeded() throws Exception {
        // reaching the application (400) instead of being blocked (401/403) proves "public"
        assertEquals(400, postJson("/api/auth/login", null, "{}").status());
        assertEquals(400, postJson("/api/auth/register", null, "{}").status());
        assertEquals(400, get("/api/auth/verify-email?token=does-not-exist", null).status());
    }

    @Test
    void invalidTokenOnPublicEndpoint_isIgnored_notRejected() throws Exception {
        Response response = postJson("/api/auth/login", "garbage.token.value", "{}");

        assertEquals(400, response.status(), response.body());
    }

    // ------------------------------------------------------ protected area

    @Test
    void protectedEndpoints_requireAuthentication() throws Exception {
        for (String path : new String[]{
                "/api/clients", "/api/masters", "/api/appointments", "/api/appointments/my", "/api/staff"}) {
            assertEquals(401, get(path, null).status(), path + " without token");
            assertEquals(401, get(path, "garbage.token.value").status(), path + " with garbage token");
        }
    }

    @Test
    void loginReturnsWorkingToken() throws Exception {
        User owner = createUser(Role.OWNER);

        Response login = postJson("/api/auth/login", null,
                "{\"email\":\"" + owner.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}");

        assertEquals(200, login.status(), login.body());
        assertTrue(login.body().contains("\"role\":\"OWNER\""), login.body());

        String token = login.body().replaceAll("(?s).*\"token\"\\s*:\\s*\"([^\"]+)\".*", "$1");
        assertEquals(200, get("/api/clients", token).status(), "token from /login must work");
    }

    @Test
    void loginReturnsTheMasterCard_forMasters_andNullForOtherRoles() throws Exception {
        User masterUser = createUser(Role.MASTER);
        User owner = createUser(Role.OWNER);

        Response master = postJson("/api/auth/login", null,
                "{\"email\":\"" + masterUser.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}");
        Response other = postJson("/api/auth/login", null,
                "{\"email\":\"" + owner.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}");

        assertEquals(200, master.status(), master.body());
        assertTrue(master.body().contains("\"masterId\":" + masterUser.getMaster().getId()), master.body());
        assertEquals(200, other.status(), other.body());
        assertTrue(other.body().contains("\"masterId\":null"), other.body());
    }

    @Test
    void unverifiedOrDisabledAccounts_cannotLogin_andTokensAreRejected() throws Exception {
        User unverified = createUser(Role.CLIENT, false, true);
        User disabled = createUser(Role.ADMIN, true, false);

        Response a = postJson("/api/auth/login", null,
                "{\"email\":\"" + unverified.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}");
        Response b = postJson("/api/auth/login", null,
                "{\"email\":\"" + disabled.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}");

        assertEquals(400, a.status(), a.body());
        assertTrue(a.body().contains("подтвердите email"), a.body());
        assertEquals(400, b.status(), b.body());
        assertTrue(b.body().contains("заблокирован"), b.body());

        // even a perfectly signed token is useless for such accounts
        assertEquals(401, get("/api/clients", tokenFor(disabled)).status());
        assertEquals(401, get("/api/appointments", tokenFor(unverified)).status());
    }

    // -------------------------------------------------------- role matrix

    @Test
    void ownerAndAdmin_haveBackOfficeAccess_onlyOwnerSeesStaff() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        String admin = tokenFor(createUser(Role.ADMIN));

        for (String path : new String[]{"/api/clients", "/api/masters", "/api/appointments"}) {
            assertEquals(200, get(path, owner).status(), "OWNER " + path);
            assertEquals(200, get(path, admin).status(), "ADMIN " + path);
        }

        assertEquals(200, get("/api/staff", owner).status(), "OWNER /api/staff");
        assertEquals(403, get("/api/staff", admin).status(), "ADMIN must not manage staff");

        // "my appointments" is a MASTER-only cabinet
        assertEquals(403, get("/api/appointments/my", owner).status());
        assertEquals(403, get("/api/appointments/my", admin).status());
    }

    @Test
    void master_seesOnlyOwnCabinet() throws Exception {
        String master = tokenFor(createUser(Role.MASTER));

        Response mine = get("/api/appointments/my", master);
        assertEquals(200, mine.status(), mine.body());
        assertTrue(mine.body().startsWith("["), mine.body());

        for (String path : new String[]{"/api/clients", "/api/masters", "/api/appointments", "/api/staff"}) {
            Response denied = get(path, master);
            assertEquals(403, denied.status(), "MASTER " + path + " -> " + denied.body());
        }

        Response write = postJson("/api/appointments", master, "{}");
        assertEquals(403, write.status(), "MASTER must not create appointments via back-office API");
    }

    @Test
    void client_hasNoAccessToBackOfficeOrMasterCabinet() throws Exception {
        String client = tokenFor(createUser(Role.CLIENT));

        for (String path : new String[]{
                "/api/clients", "/api/masters", "/api/appointments", "/api/appointments/my", "/api/staff"}) {
            assertEquals(403, get(path, client).status(), "CLIENT " + path);
        }
    }

    @Test
    void forbiddenResponse_is403_withMessage_not409() throws Exception {
        String client = tokenFor(createUser(Role.CLIENT));

        Response response = get("/api/clients", client);

        assertEquals(403, response.status(), response.body());
        assertTrue(response.body().contains("Недостаточно прав"), response.body());
        assertFalse(response.body().contains("Access Denied"), response.body());
    }

    @Test
    void roleComesFromDatabase_notFromToken() throws Exception {
        User user = createUser(Role.OWNER);
        String oldOwnerToken = tokenFor(user);
        assertEquals(200, get("/api/staff", oldOwnerToken).status());

        // demote in the database: the already issued token must lose its power at once
        user.setRole(Role.CLIENT);
        userRepository.save(user);

        assertEquals(403, get("/api/staff", oldOwnerToken).status(),
                "token claims must not keep old privileges");
    }

    @Test
    void masterWithoutProfileCard_getsForbidden_not409() throws Exception {
        // MASTER account that is not linked to a master card
        User user = new User();
        user.setFullName("IT orphan master");
        user.setEmail(uniqueEmail("orphan"));
        user.setPassword(passwordEncoder.encode(PASSWORD));
        user.setRole(Role.MASTER);
        user.setEmailVerified(true);
        user.setEnabled(true);
        User saved = userRepository.save(user);
        onCleanup(() -> userRepository.deleteById(saved.getId()));

        Response response = get("/api/appointments/my", tokenFor(saved));

        // AppointmentService throws ResponseStatusException(FORBIDDEN): status must survive
        assertEquals(403, response.status(), response.body());
    }
}
