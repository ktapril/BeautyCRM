package ru.angeliclik.crm;

import org.junit.jupiter.api.Test;
import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.catalog.BeautyService;
import ru.angeliclik.crm.model.AppointmentStatus;
import ru.angeliclik.crm.model.Client;
import ru.angeliclik.crm.model.Master;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** GET /api/masters/{id}/availability?serviceId=&date= - and its agreement with POST /api/appointments. */
class AvailabilityIntegrationTest extends IntegrationTestBase {

    private final LocalDate day = futureDate();

    private Response availability(String token, Master master, long serviceId, String date) throws Exception {
        return get("/api/masters/" + master.getId() + "/availability?serviceId=" + serviceId + "&date=" + date, token);
    }

    private Response availability(String token, Master master, long serviceId) throws Exception {
        return availability(token, master, serviceId, day.toString());
    }

    private Response book(String token, Client client, Master master, long serviceId, String hhmm) throws Exception {
        return postJson("/api/appointments", token,
                appointmentJson(client, master, serviceId, day.atTime(java.time.LocalTime.parse(hhmm))));
    }

    /** Master works 10:00-14:00 on {@code day}; 60 minute service; salon step is 30 minutes. */
    private record Setup(String owner, Master master, Client client, BeautyService service) {}

    private Setup setup(Integer customMinutes) {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        Client client = createClient(uniqueEmail("c"));
        cleanAppointmentsOf(master);
        BeautyService service = createService("IT Slots", "100.00", 60);
        link(master, service, null, customMinutes);
        workOnly(master, day, "10:00", "14:00");
        return new Setup(owner, master, client, service);
    }

    @Test
    void freeSlots_respectWorkingHoursAndServiceDuration() throws Exception {
        Setup s = setup(null);

        Response response = availability(s.owner(), s.master(), s.service().getId());

        assertEquals(200, response.status(), response.body());
        assertEquals(List.of("10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00"), slotStarts(response));
        assertTrue(response.body().contains("\"durationMinutes\":60"), response.body());
        assertTrue(response.body().contains("\"stepMinutes\":30"), response.body());
        assertTrue(response.body().contains("\"end\":\"14:00\""), "last slot ends exactly at closing time: " + response.body());
    }

    @Test
    void masterPersonalDurationIsUsed() throws Exception {
        Setup s = setup(90);

        Response response = availability(s.owner(), s.master(), s.service().getId());

        assertEquals(List.of("10:00", "10:30", "11:00", "11:30", "12:00", "12:30"), slotStarts(response));
        assertTrue(response.body().contains("\"durationMinutes\":90"), response.body());
    }

    @Test
    void existingAppointmentBlocksOverlappingStarts_exampleFromTheRequirements() throws Exception {
        Setup s = setup(null);
        assertEquals(200, book(s.owner(), s.client(), s.master(), s.service().getId(), "11:00").status());

        // 11:00-12:00 is taken: 10:30 and 11:30 overlap it, 10:00 and 12:00 only touch it
        assertEquals(List.of("10:00", "12:00", "12:30", "13:00"),
                slotStarts(availability(s.owner(), s.master(), s.service().getId())));
    }

    @Test
    void canceledAppointmentDoesNotBlock() throws Exception {
        Setup s = setup(null);
        assertEquals(200, book(s.owner(), s.client(), s.master(), s.service().getId(), "11:00").status());

        var appointment = appointmentRepository.findByMaster_IdOrderByStartTimeAsc(s.master().getId()).get(0);
        appointment.setStatus(AppointmentStatus.CANCELED);
        appointmentRepository.save(appointment);

        assertTrue(slotStarts(availability(s.owner(), s.master(), s.service().getId())).contains("11:00"));
    }

    @Test
    void timeOffRemovesSlots() throws Exception {
        Setup s = setup(null);
        assertEquals(201, postJson("/api/masters/" + s.master().getId() + "/time-off", s.owner(),
                "{\"startAt\":\"" + day + "T12:00:00\",\"endAt\":\"" + day + "T13:00:00\",\"type\":\"BREAK\"}").status());

        assertEquals(List.of("10:00", "10:30", "11:00", "13:00"),
                slotStarts(availability(s.owner(), s.master(), s.service().getId())));
    }

    @Test
    void dayOffAndDayWithoutSchedule_haveNoSlots() throws Exception {
        Setup s = setup(null);

        // the next day has no working hours for this master (only one weekday was configured)
        assertEquals(List.of(), slotStarts(availability(s.owner(), s.master(), s.service().getId(), day.plusDays(1).toString())));

        assertEquals(201, postJson("/api/masters/" + s.master().getId() + "/time-off", s.owner(),
                "{\"startAt\":\"" + day + "T00:00:00\",\"endAt\":\"" + day.plusDays(1) + "T00:00:00\",\"type\":\"DAY_OFF\"}").status());
        assertEquals(List.of(), slotStarts(availability(s.owner(), s.master(), s.service().getId())));
    }

    @Test
    void pastDatesHaveNoSlots() throws Exception {
        Setup s = setup(null);

        assertEquals(List.of(), slotStarts(availability(s.owner(), s.master(), s.service().getId(), "2020-01-06")));
    }

    // ---------------------------------------------- the offered time is accepted

    @Test
    void everyOfferedSlotCanBeBooked_andOtherTimesAreRefused() throws Exception {
        Setup s = setup(null);
        assertEquals(201, postJson("/api/masters/" + s.master().getId() + "/time-off", s.owner(),
                "{\"startAt\":\"" + day + "T12:00:00\",\"endAt\":\"" + day + "T13:00:00\",\"type\":\"BREAK\"}").status());
        assertEquals(200, book(s.owner(), s.client(), s.master(), s.service().getId(), "10:00").status());

        List<String> offered = slotStarts(availability(s.owner(), s.master(), s.service().getId()));
        // 10:00-11:00 is booked; 12:00-13:00 is time off, so 11:30 and 12:30 (which run into it) are gone too
        assertEquals(List.of("11:00", "13:00"), offered);

        for (String start : offered) {
            Response booked = book(s.owner(), s.client(), s.master(), s.service().getId(), start);
            assertEquals(200, booked.status(), "offered slot " + start + " must be accepted: " + booked.body());
        }

        // everything is taken now; any further attempt is refused, not a 500
        for (String start : List.of("10:00", "10:30", "11:00", "12:00", "12:30", "13:00", "13:30")) {
            Response refused = book(s.owner(), s.client(), s.master(), s.service().getId(), start);
            assertEquals(409, refused.status(), "start " + start + ": " + refused.body());
        }
    }

    // ---------------------------------------------------------------- errors

    @Test
    void errorsAndAccess() throws Exception {
        Setup s = setup(null);
        long serviceId = s.service().getId();
        String client = tokenFor(createUser(Role.CLIENT));

        assertEquals(200, availability(client, s.master(), serviceId).status(), "clients need it to book");
        assertEquals(401, availability(null, s.master(), serviceId).status());

        assertEquals(404, get("/api/masters/987654321/availability?serviceId=" + serviceId + "&date=" + day, s.owner()).status());
        assertEquals(404, availability(s.owner(), s.master(), 987654321L).status(), "unknown service");

        BeautyService notOffered = createService("IT Not offered", "100.00", 30);
        assertEquals(409, availability(s.owner(), s.master(), notOffered.getId()).status(), "master does not perform it");

        BeautyService archived = createService("IT Archived slots", "100.00", 30);
        link(s.master(), archived, null, null);
        archived.setActive(false);
        serviceRepository.save(archived);
        assertEquals(409, availability(s.owner(), s.master(), archived.getId()).status(), "service is disabled");

        assertEquals(400, get("/api/masters/" + s.master().getId() + "/availability?date=" + day, s.owner()).status(), "serviceId missing");
        assertEquals(400, get("/api/masters/" + s.master().getId() + "/availability?serviceId=" + serviceId, s.owner()).status(), "date missing");
        assertEquals(400, availability(s.owner(), s.master(), serviceId, "2030-13-45").status(), "not a date");
        assertEquals(400, availability(s.owner(), s.master(), serviceId, "05.03.2030").status(), "only ISO dates");
    }
}
