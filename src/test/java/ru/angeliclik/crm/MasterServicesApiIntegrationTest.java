package ru.angeliclik.crm;

import org.junit.jupiter.api.Test;
import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.auth.User;
import ru.angeliclik.crm.catalog.BeautyService;
import ru.angeliclik.crm.model.Master;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Which master performs which service: /api/masters/{id}/services and /api/services/{id}/masters. */
class MasterServicesApiIntegrationTest extends IntegrationTestBase {

    private static String add(long serviceId, String price, Integer minutes) {
        return "{\"serviceId\":" + serviceId
                + (price == null ? "" : ",\"customPrice\":" + price)
                + (minutes == null ? "" : ",\"customDurationMinutes\":" + minutes) + "}";
    }

    @Test
    void assignListUpdateAndRemove() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        BeautyService service = createService("IT Link", "2000.00", 60);
        String base = "/api/masters/" + master.getId() + "/services";

        Response added = postJson(base, owner, add(service.getId(), "2500.00", 90));
        assertEquals(201, added.status(), added.body());
        assertTrue(added.body().contains("\"effectivePrice\":2500"), added.body());
        assertTrue(added.body().contains("\"effectiveDurationMinutes\":90"), added.body());

        Response list = get(base, owner);
        assertEquals(200, list.status(), list.body());
        assertTrue(list.body().contains(service.getName()));

        Response masters = get("/api/services/" + service.getId() + "/masters", owner);
        assertEquals(200, masters.status(), masters.body());
        assertTrue(masters.body().contains("\"masterId\":" + master.getId()), masters.body());
        assertFalse(masters.body().contains("@test.local"), "no contact data in this list: " + masters.body());

        // personal values can be changed or cleared (null = catalog value)
        Response cleared = putJson(base + "/" + service.getId(), owner, "{}");
        assertEquals(200, cleared.status(), cleared.body());
        assertTrue(cleared.body().contains("\"effectivePrice\":2000"), cleared.body());
        assertTrue(cleared.body().contains("\"effectiveDurationMinutes\":60"), cleared.body());

        assertEquals(204, delete(base + "/" + service.getId(), owner).status());
        assertFalse(get(base, owner).body().contains(service.getName()));
        assertEquals(404, delete(base + "/" + service.getId(), owner).status(), "already removed");
    }

    @Test
    void duplicateLinkIsRejected() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        BeautyService service = createService("IT Dup link", "100.00", 30);
        String base = "/api/masters/" + master.getId() + "/services";

        assertEquals(201, postJson(base, owner, add(service.getId(), null, null)).status());
        Response again = postJson(base, owner, add(service.getId(), null, null));

        assertEquals(409, again.status(), again.body());
        assertTrue(again.body().contains("уже оказывает"), again.body());
    }

    @Test
    void invalidAndMissingReferences() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        BeautyService service = createService("IT Ref", "100.00", 30);
        String base = "/api/masters/" + master.getId() + "/services";

        assertEquals(400, postJson(base, owner, "{}").status(), "serviceId is required");
        assertEquals(400, postJson(base, owner, add(service.getId(), "-5", null)).status(), "negative price");
        assertEquals(400, postJson(base, owner, add(service.getId(), null, 0)).status(), "zero duration");
        assertEquals(400, postJson(base, owner, add(service.getId(), null, 5000)).status(), "huge duration");

        assertEquals(404, postJson(base, owner, add(987654321L, null, null)).status(), "service does not exist");
        assertEquals(404, postJson("/api/masters/987654321/services", owner, add(service.getId(), null, null)).status(),
                "master does not exist");
        assertEquals(404, get("/api/masters/987654321/services", owner).status());
        assertEquals(404, putJson(base + "/" + service.getId(), owner, "{}").status(), "link does not exist");
    }

    @Test
    void aMasterDoesNotPerformTheWholeCatalogAutomatically() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master first = createMaster(uniqueEmail("m1"));
        Master second = createMaster(uniqueEmail("m2"));
        BeautyService onlyFirst = createService("IT Only first", "100.00", 30);
        link(first, onlyFirst, null, null);

        Response ofFirst = get("/api/services/" + onlyFirst.getId() + "/masters", owner);
        assertTrue(ofFirst.body().contains("\"masterId\":" + first.getId()), ofFirst.body());
        assertFalse(ofFirst.body().contains("\"masterId\":" + second.getId()), ofFirst.body());

        assertEquals("[]", get("/api/masters/" + second.getId() + "/services", owner).body());
    }

    @Test
    void deletedMasterIsNotListed() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        BeautyService service = createService("IT Gone", "100.00", 30);
        link(master, service, null, null);

        master.setDeleted(true);
        masterRepository.save(master);

        assertEquals("[]", get("/api/services/" + service.getId() + "/masters", owner).body());
        assertEquals(404, get("/api/masters/" + master.getId() + "/services", owner).status());
    }

    // ----------------------------------------------------------------- roles

    @Test
    void roles_readAndWrite() throws Exception {
        User masterUser = createUser(Role.MASTER);
        Master own = masterUser.getMaster();
        Master other = createMaster(uniqueEmail("other"));
        String ownerToken = tokenFor(createUser(Role.OWNER));
        String adminToken = tokenFor(createUser(Role.ADMIN));
        String masterToken = tokenFor(masterUser);
        String clientToken = tokenFor(createUser(Role.CLIENT));

        BeautyService active = createService("IT Role active", "100.00", 30);
        BeautyService archived = createService("IT Role archived", "100.00", 30);
        link(own, active, null, null);
        link(own, archived, null, null);
        archived.setActive(false);
        serviceRepository.save(archived);

        String ownBase = "/api/masters/" + own.getId() + "/services";
        String otherBase = "/api/masters/" + other.getId() + "/services";

        // staff and the master himself see everything, including archived services
        assertTrue(get(ownBase, ownerToken).body().contains(archived.getName()));
        assertTrue(get(ownBase, masterToken).body().contains(archived.getName()));
        // a client sees active services only
        Response forClient = get(ownBase, clientToken);
        assertEquals(200, forClient.status(), forClient.body());
        assertTrue(forClient.body().contains(active.getName()));
        assertFalse(forClient.body().contains(archived.getName()));

        assertEquals(403, get(otherBase, masterToken).status(), "a master may not look at another master's list");

        // only OWNER / ADMIN change assignments
        assertEquals(201, postJson(otherBase, adminToken, add(active.getId(), null, null)).status());
        assertEquals(403, postJson(otherBase, masterToken, add(archived.getId(), null, null)).status());
        assertEquals(403, postJson(otherBase, clientToken, add(archived.getId(), null, null)).status());
        assertEquals(403, delete(otherBase + "/" + active.getId(), masterToken).status());
        assertEquals(403, putJson(otherBase + "/" + active.getId(), clientToken, "{}").status());
        assertEquals(401, get(ownBase, null).status());
    }
}
