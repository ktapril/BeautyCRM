package ru.angeliclik.crm;

import org.junit.jupiter.api.Test;
import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.auth.User;
import ru.angeliclik.crm.catalog.BeautyService;
import ru.angeliclik.crm.model.Client;
import ru.angeliclik.crm.model.Master;
import ru.angeliclik.crm.schedule.WorkingHours;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Working hours and time off: CRUD, validation, overlaps, protection of existing appointments, roles. */
class ScheduleApiIntegrationTest extends IntegrationTestBase {

    private static String hours(int weekday, String from, String to) {
        return "{\"weekday\":" + weekday + ",\"startTime\":\"" + from + "\",\"endTime\":\"" + to + "\"}";
    }

    private static String off(String from, String to, String type) {
        return "{\"startAt\":\"" + from + "\",\"endAt\":\"" + to + "\",\"type\":\"" + type + "\",\"reason\":\"it\"}";
    }

    // --------------------------------------------------------- working hours

    @Test
    void workingHours_createReadUpdateDelete() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        String base = "/api/masters/" + master.getId();

        Response created = postJson(base + "/working-hours", owner, hours(1, "09:00", "13:00"));
        assertEquals(201, created.status(), created.body());
        assertTrue(created.body().contains("\"startTime\":\"09:00\""), created.body());
        long id = idOf(created);

        Response schedule = get(base + "/schedule", owner);
        assertEquals(200, schedule.status(), schedule.body());
        assertTrue(schedule.body().contains("\"weekday\":1"), schedule.body());

        Response updated = putJson(base + "/working-hours/" + id, owner, hours(2, "10:00", "12:00"));
        assertEquals(200, updated.status(), updated.body());
        assertTrue(updated.body().contains("\"weekday\":2"), updated.body());

        assertEquals(204, delete(base + "/working-hours/" + id, owner).status());
        assertEquals(404, delete(base + "/working-hours/" + id, owner).status(), "already deleted");
        assertEquals(404, putJson(base + "/working-hours/" + id, owner, hours(1, "09:00", "10:00")).status());
    }

    @Test
    void overlappingOrDuplicateIntervals_areConflicts_butTouchingAndOtherWeekdaysAreFine() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        String url = "/api/masters/" + master.getId() + "/working-hours";

        assertEquals(201, postJson(url, owner, hours(1, "09:00", "13:00")).status());

        assertEquals(409, postJson(url, owner, hours(1, "09:00", "13:00")).status(), "exact duplicate");
        assertEquals(409, postJson(url, owner, hours(1, "12:00", "15:00")).status(), "partial overlap");
        assertEquals(409, postJson(url, owner, hours(1, "10:00", "11:00")).status(), "inside");
        Response conflict = postJson(url, owner, hours(1, "08:00", "09:30"));
        assertEquals(409, conflict.status(), conflict.body());
        assertTrue(conflict.body().contains("09:00–13:00"), "message names the existing interval: " + conflict.body());

        assertEquals(201, postJson(url, owner, hours(1, "13:00", "18:00")).status(), "touching is allowed");
        assertEquals(201, postJson(url, owner, hours(2, "09:00", "13:00")).status(), "another weekday");
    }

    @Test
    void updatingAnIntervalMayOverlapItself_butNotAnotherInterval() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        String url = "/api/masters/" + master.getId() + "/working-hours";

        long morning = idOf(postJson(url, owner, hours(1, "09:00", "13:00")));
        assertEquals(201, postJson(url, owner, hours(1, "14:00", "18:00")).status());

        assertEquals(200, putJson(url + "/" + morning, owner, hours(1, "09:00", "12:00")).status(), "shrink itself");
        assertEquals(200, putJson(url + "/" + morning, owner, hours(1, "08:00", "13:30")).status(), "grow itself");
        assertEquals(409, putJson(url + "/" + morning, owner, hours(1, "09:00", "15:00")).status(), "runs into 14-18");
    }

    @Test
    void workingHoursValidation() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        String url = "/api/masters/" + master.getId() + "/working-hours";

        assertEquals(400, postJson(url, owner, "{}").status());
        assertEquals(400, postJson(url, owner, hours(0, "09:00", "10:00")).status(), "weekday 0");
        assertEquals(400, postJson(url, owner, hours(8, "09:00", "10:00")).status(), "weekday 8");
        assertEquals(400, postJson(url, owner, hours(1, "10:00", "09:00")).status(), "end before start");
        assertEquals(400, postJson(url, owner, hours(1, "10:00", "10:00")).status(), "empty interval");
        assertEquals(400, postJson(url, owner, hours(1, "09:00:30", "10:00")).status(), "seconds");
        assertEquals(400, postJson(url, owner, hours(1, "9am", "10:00")).status(), "not a time");
        assertEquals(404, postJson("/api/masters/987654321/working-hours", owner, hours(1, "09:00", "10:00")).status());
    }

    // -------------------------------------------------------------- time off

    @Test
    void timeOff_createReadUpdateDelete_andOverlapsAreRejected() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        String base = "/api/masters/" + master.getId();
        LocalDate day = futureDate();

        Response created = postJson(base + "/time-off", owner,
                off(day + "T00:00:00", day.plusDays(1) + "T00:00:00", "DAY_OFF"));
        assertEquals(201, created.status(), created.body());
        long id = idOf(created);

        Response schedule = get(base + "/schedule", owner);
        assertTrue(schedule.body().contains("DAY_OFF"), schedule.body());

        assertEquals(409, postJson(base + "/time-off", owner,
                off(day + "T10:00:00", day + "T12:00:00", "BREAK")).status(), "inside an existing period");
        assertEquals(201, postJson(base + "/time-off", owner,
                off(day.plusDays(1) + "T00:00:00", day.plusDays(8) + "T00:00:00", "VACATION")).status(),
                "touching is fine");

        Response updated = putJson(base + "/time-off/" + id, owner,
                off(day + "T00:00:00", day + "T12:00:00", "SICK_LEAVE"));
        assertEquals(200, updated.status(), updated.body());
        assertTrue(updated.body().contains("SICK_LEAVE"), updated.body());

        assertEquals(204, delete(base + "/time-off/" + id, owner).status());
        assertEquals(404, delete(base + "/time-off/" + id, owner).status());
    }

    @Test
    void timeOffValidation() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        String url = "/api/masters/" + master.getId() + "/time-off";
        LocalDate day = futureDate();

        assertEquals(400, postJson(url, owner, "{}").status());
        assertEquals(400, postJson(url, owner, off(day + "T12:00:00", day + "T10:00:00", "BREAK")).status(), "end before start");
        assertEquals(400, postJson(url, owner, off(day + "T10:00:00", day + "T10:00:00", "BREAK")).status(), "empty period");
        assertEquals(400, postJson(url, owner, off(day + "T10:00:00", day + "T11:00:00", "HOLIDAY")).status(), "unknown type");
        assertEquals(400, postJson(url, owner, off(day + "T10:00:30", day + "T11:00:00", "BREAK")).status(), "seconds");
        assertEquals(400, postJson(url, owner, off("tomorrow", day + "T11:00:00", "BREAK")).status(), "not a date");
    }

    // --------------------------- existing appointments are never left outside the schedule

    /** Master works every day 09-18; one appointment on {@code futureDate()} at 16:00-17:00. */
    private record Booked(String owner, Master master, long hoursId) {}

    private Booked masterWithOneAppointment() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        Client client = createClient(uniqueEmail("c"));
        cleanAppointmentsOf(master);
        BeautyService service = createService("IT Guard", "100.00", 60);
        link(master, service, null, null);
        workEveryDay(master, "09:00", "18:00");

        Response booked = postJson("/api/appointments", owner,
                appointmentJson(client, master, service.getId(), futureDate().atTime(16, 0)));
        assertEquals(200, booked.status(), booked.body());

        WorkingHours row = workingHoursRepository
                .findByMasterIdAndWeekdayOrderByStartTimeAsc(master.getId(), futureDate().getDayOfWeek().getValue()).get(0);
        return new Booked(owner, master, row.getId());
    }

    @Test
    void changesThatWouldStrandAnAppointment_areRejected() throws Exception {
        Booked b = masterWithOneAppointment();
        String base = "/api/masters/" + b.master().getId();
        int weekday = futureDate().getDayOfWeek().getValue();

        Response remove = delete(base + "/working-hours/" + b.hoursId(), b.owner());
        assertEquals(409, remove.status(), remove.body());
        assertTrue(remove.body().contains("предстоящие записи"), remove.body());

        assertEquals(409, putJson(base + "/working-hours/" + b.hoursId(), b.owner(), hours(weekday, "09:00", "15:00")).status(),
                "shrinking so that 16:00 is no longer covered");
        assertEquals(409, putJson(base + "/working-hours/" + b.hoursId(), b.owner(), hours(weekday, "09:00", "16:30")).status(),
                "17:00 would be cut off");
        assertEquals(409, postJson(base + "/time-off", b.owner(),
                off(futureDate() + "T15:30:00", futureDate() + "T16:30:00", "BREAK")).status(), "time off over the appointment");

        // changes that leave the appointment untouched are fine
        assertEquals(200, putJson(base + "/working-hours/" + b.hoursId(), b.owner(), hours(weekday, "10:00", "17:30")).status());
        assertEquals(201, postJson(base + "/time-off", b.owner(),
                off(futureDate() + "T12:00:00", futureDate() + "T13:00:00", "BREAK")).status());
        assertEquals(201, postJson(base + "/time-off", b.owner(),
                off(futureDate().plusDays(1) + "T00:00:00", futureDate().plusDays(2) + "T00:00:00", "DAY_OFF")).status());
    }

    @Test
    void canceledAppointmentsDoNotBlockScheduleChanges() throws Exception {
        Booked b = masterWithOneAppointment();
        var appointment = appointmentRepository.findByMaster_IdOrderByStartTimeAsc(b.master().getId()).get(0);
        appointment.setStatus(ru.angeliclik.crm.model.AppointmentStatus.CANCELED);
        appointmentRepository.save(appointment);

        assertEquals(204, delete("/api/masters/" + b.master().getId() + "/working-hours/" + b.hoursId(), b.owner()).status());
    }

    // ----------------------------------------------------------------- roles

    @Test
    void roles() throws Exception {
        User masterUser = createUser(Role.MASTER);
        Master own = masterUser.getMaster();
        Master other = createMaster(uniqueEmail("other"));
        String masterToken = tokenFor(masterUser);
        String clientToken = tokenFor(createUser(Role.CLIENT));
        String adminToken = tokenFor(createUser(Role.ADMIN));
        String ownBase = "/api/masters/" + own.getId();
        String otherBase = "/api/masters/" + other.getId();

        // reading: staff and the master himself
        assertEquals(200, get(ownBase + "/schedule", masterToken).status());
        assertEquals(403, get(otherBase + "/schedule", masterToken).status(), "another master's schedule");
        assertEquals(403, get(ownBase + "/schedule", clientToken).status());
        assertEquals(200, get(otherBase + "/schedule", adminToken).status());

        // writing: OWNER and ADMIN only - a master cannot even change his own hours
        assertEquals(403, postJson(ownBase + "/working-hours", masterToken, hours(1, "09:00", "10:00")).status());
        assertEquals(403, postJson(ownBase + "/time-off", masterToken, off("2030-01-01T00:00:00", "2030-01-02T00:00:00", "DAY_OFF")).status());
        assertEquals(403, delete(ownBase + "/working-hours/1", masterToken).status());
        assertEquals(403, postJson(ownBase + "/working-hours", clientToken, hours(1, "09:00", "10:00")).status());
        assertEquals(201, postJson(otherBase + "/working-hours", adminToken, hours(1, "09:00", "10:00")).status());

        assertEquals(401, get(ownBase + "/schedule", null).status());
        assertEquals(404, get("/api/masters/987654321/schedule", adminToken).status());
    }
}
