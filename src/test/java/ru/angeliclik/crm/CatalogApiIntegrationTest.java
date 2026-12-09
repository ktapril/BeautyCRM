package ru.angeliclik.crm;

import org.junit.jupiter.api.Test;
import ru.angeliclik.crm.auth.Role;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** /api/services: CRUD, validation, conflicts, archive instead of delete, roles. */
class CatalogApiIntegrationTest extends IntegrationTestBase {

    private static String json(String name, String price, int minutes) {
        return "{\"name\":\"" + name + "\",\"description\":\"d\",\"price\":" + price
                + ",\"durationMinutes\":" + minutes + "}";
    }

    private long createViaApi(String token, String name) throws Exception {
        Response created = postJson("/api/services", token, json(name, "2500.50", 60));
        assertEquals(201, created.status(), created.body());
        long id = idOf(created);
        trackService(id);
        return id;
    }

    @Test
    void ownerCreatesReadsUpdatesDisablesAndDeletesAService() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        String name = uniqueName("IT Cleaning");

        Response created = postJson("/api/services", owner, json(name, "2500.50", 60));
        assertEquals(201, created.status(), created.body());
        assertTrue(created.body().contains("\"active\":true"), "new services are active: " + created.body());
        long id = idOf(created);
        trackService(id);

        Response one = get("/api/services/" + id, owner);
        assertEquals(200, one.status(), one.body());
        assertTrue(one.body().contains(name));
        assertTrue(one.body().contains("2500.5"), one.body());

        assertTrue(get("/api/services", owner).body().contains(name), "listed");

        String newName = uniqueName("IT Cleaning v2");
        Response updated = putJson("/api/services/" + id, owner, json(newName, "3000.00", 90));
        assertEquals(200, updated.status(), updated.body());
        assertTrue(updated.body().contains(newName));
        assertTrue(updated.body().contains("\"durationMinutes\":90"), updated.body());

        Response disabled = patchJson("/api/services/" + id + "/status", owner, "{\"active\":false}");
        assertEquals(200, disabled.status(), disabled.body());
        assertTrue(disabled.body().contains("\"active\":false"), disabled.body());

        assertFalse(get("/api/services", owner).body().contains(newName), "disabled: hidden from the default list");
        assertTrue(get("/api/services?includeInactive=true", owner).body().contains(newName), "staff may list archived");

        assertEquals(204, delete("/api/services/" + id, owner).status());
        assertEquals(404, get("/api/services/" + id, owner).status());
    }

    @Test
    void validationErrors_are400_withReadableMessage() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));

        Response empty = postJson("/api/services", owner, "{}");
        assertEquals(400, empty.status(), empty.body());
        assertTrue(empty.body().contains("message"), empty.body());

        String[] bad = {
                json("", "100", 60),                                  // blank name
                json("x", "-1", 60),                                  // negative price
                json("x", "10.999", 60),                              // too many fraction digits
                json("x", "100", 0),                                  // duration too short
                json("x", "100", 721),                                // duration too long
                "{\"name\":\"x\",\"price\":\"abc\",\"durationMinutes\":60}"   // not a number
        };
        for (String body : bad) {
            assertEquals(400, postJson("/api/services", owner, body).status(), body);
        }
    }

    @Test
    void duplicateName_isConflict_caseInsensitive() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        String name = uniqueName("IT Duplicate");
        long id = createViaApi(owner, name);

        Response same = postJson("/api/services", owner, json(name.toUpperCase(), "100", 30));
        assertEquals(409, same.status(), same.body());
        assertTrue(same.body().contains("уже существует"), same.body());

        // renaming another service to an existing name is a conflict too
        long other = createViaApi(owner, uniqueName("IT Other"));
        assertEquals(409, putJson("/api/services/" + other, owner, json(name, "100", 30)).status());

        // updating a service with its own name is fine
        assertEquals(200, putJson("/api/services/" + id, owner, json(name, "999", 30)).status());
    }

    @Test
    void missingService_is404_forEveryOperation() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        long missing = 987654321L;

        assertEquals(404, get("/api/services/" + missing, owner).status());
        assertEquals(404, putJson("/api/services/" + missing, owner, json("x", "1", 10)).status());
        assertEquals(404, patchJson("/api/services/" + missing + "/status", owner, "{\"active\":false}").status());
        assertEquals(404, delete("/api/services/" + missing, owner).status());
        assertEquals(404, get("/api/services/" + missing + "/masters", owner).status());
        assertEquals(400, get("/api/services/abc", owner).status(), "not a number");
    }

    @Test
    void bookedServiceCannotBeDeleted_butCanBeDisabled() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        var master = createMaster(uniqueEmail("m"));
        var client = createClient(uniqueEmail("c"));
        cleanAppointmentsOf(master);
        var service = createService("IT Booked", "1000.00", 60);
        link(master, service, null, null);
        workOnly(master, futureDate(), "09:00", "18:00");

        Response booked = postJson("/api/appointments", owner,
                appointmentJson(client, master, service.getId(), futureDate().atTime(10, 0)));
        assertEquals(200, booked.status(), booked.body());

        Response delete = delete("/api/services/" + service.getId(), owner);
        assertEquals(409, delete.status(), delete.body());
        assertTrue(delete.body().contains("Отключите"), delete.body());
        assertEquals(200, get("/api/services/" + service.getId(), owner).status(), "still there");

        assertEquals(200, patchJson("/api/services/" + service.getId() + "/status", owner, "{\"active\":false}").status());
    }

    @Test
    void statusPatchNeedsActiveField() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        long id = createViaApi(owner, uniqueName("IT Status"));

        assertEquals(400, patchJson("/api/services/" + id + "/status", owner, "{}").status());
    }

    // ----------------------------------------------------------------- roles

    @Test
    void adminManagesTheCatalog() throws Exception {
        String admin = tokenFor(createUser(Role.ADMIN));
        long id = createViaApi(admin, uniqueName("IT Admin"));

        assertEquals(200, putJson("/api/services/" + id, admin, json(uniqueName("IT Admin2"), "1", 10)).status());
        assertEquals(204, delete("/api/services/" + id, admin).status());
    }

    @Test
    void masterAndClient_mayReadActiveServices_butNeverChangeThem() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        String master = tokenFor(createUser(Role.MASTER));
        String client = tokenFor(createUser(Role.CLIENT));

        String activeName = uniqueName("IT Active");
        String hiddenName = uniqueName("IT Hidden");
        long active = createViaApi(owner, activeName);
        long hidden = createViaApi(owner, hiddenName);
        patchJson("/api/services/" + hidden + "/status", owner, "{\"active\":false}");

        for (String token : new String[]{master, client}) {
            Response list = get("/api/services?includeInactive=true", token);
            assertEquals(200, list.status(), list.body());
            assertTrue(list.body().contains(activeName));
            assertFalse(list.body().contains(hiddenName), "includeInactive is ignored for non-staff");

            assertEquals(200, get("/api/services/" + active, token).status());
            assertEquals(404, get("/api/services/" + hidden, token).status(), "archived service is invisible");

            assertEquals(403, postJson("/api/services", token, json("x", "1", 10)).status());
            assertEquals(403, putJson("/api/services/" + active, token, json("x", "1", 10)).status());
            assertEquals(403, patchJson("/api/services/" + active + "/status", token, "{\"active\":false}").status());
            assertEquals(403, delete("/api/services/" + active, token).status());
        }
    }

    @Test
    void withoutToken_everythingIs401() throws Exception {
        assertEquals(401, get("/api/services", null).status());
        assertEquals(401, postJson("/api/services", null, json("x", "1", 10)).status());
        assertEquals(401, delete("/api/services/1", null).status());
    }
}
