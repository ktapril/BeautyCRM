package ru.angeliclik.crm;

import org.junit.jupiter.api.Test;
import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.catalog.BeautyService;
import ru.angeliclik.crm.model.Appointment;
import ru.angeliclik.crm.model.AppointmentStatus;
import ru.angeliclik.crm.model.Client;
import ru.angeliclik.crm.model.Master;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * POST /api/appointments: catalog snapshot, schedule checks, overlaps, errors,
 * roles and concurrent booking - over real HTTP and real database transactions.
 */
class AppointmentBookingIntegrationTest extends IntegrationTestBase {

    private final LocalDate day = futureDate();

    private LocalDateTime at(String hhmm) {
        return day.atTime(LocalTime.parse(hhmm));
    }

    /** Master works 09:00-18:00 on {@code day} only, performs one 60 minute service. */
    private record Setup(String owner, Master master, Client client, BeautyService service) {}

    private Setup setup() {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        Client client = createClient(uniqueEmail("c"));
        cleanAppointmentsOf(master);
        BeautyService service = createService("IT Facial", "3500.00", 60);
        link(master, service, null, null);
        workOnly(master, day, "09:00", "18:00");
        return new Setup(owner, master, client, service);
    }

    private Response book(Setup s, String hhmm) throws Exception {
        return postJson("/api/appointments", s.owner(), appointmentJson(s.client(), s.master(), s.service().getId(), at(hhmm)));
    }

    private void assertRefused(Response response, String expectedText) {
        assertEquals(409, response.status(), response.body());
        assertTrue(response.body().contains(expectedText), "expected '" + expectedText + "' in " + response.body());
    }

    // ---------------------------------------------------------- success path

    @Test
    void bookingInsideWorkingHours_succeeds_andCopiesServiceDataIntoTheAppointment() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        Client client = createClient(uniqueEmail("c"));
        cleanAppointmentsOf(master);
        BeautyService service = createService("IT Facial", "3500.00", 60);
        link(master, service, "4000.00", 90);              // this master: pricier and slower
        workOnly(master, day, "09:00", "18:00");

        Response response = postJson("/api/appointments", owner,
                appointmentJson(client, master, service.getId(), at("10:00")));
        assertEquals(200, response.status(), response.body());

        Appointment saved = appointmentRepository.findByMaster_IdOrderByStartTimeAsc(master.getId()).get(0);
        assertEquals(service.getId(), saved.getServiceId());
        assertEquals(service.getName(), saved.getServiceName());
        assertEquals(0, new BigDecimal("4000.00").compareTo(saved.getPrice()), "master's personal price");
        assertEquals(90, saved.getDurationMinutes().intValue(), "master's personal duration");
        assertEquals(at("11:30"), saved.getEndTime());
        assertEquals(AppointmentStatus.SCHEDULED, saved.getStatus());

        // history survives catalog changes
        service.setPrice(new BigDecimal("9999.00"));
        service.setDurationMinutes(15);
        serviceRepository.save(service);

        Appointment again = appointmentRepository.findById(saved.getId()).orElseThrow();
        assertEquals(0, new BigDecimal("4000.00").compareTo(again.getPrice()), "old price must not change");
        assertEquals(90, again.getDurationMinutes().intValue(), "old duration must not change");
    }

    @Test
    void usesCatalogValues_whenTheMasterHasNoPersonalOnes() throws Exception {
        Setup s = setup();

        assertEquals(200, book(s, "10:00").status());

        Appointment saved = appointmentRepository.findByMaster_IdOrderByStartTimeAsc(s.master().getId()).get(0);
        assertEquals(0, new BigDecimal("3500.00").compareTo(saved.getPrice()));
        assertEquals(60, saved.getDurationMinutes().intValue());
    }

    @Test
    void exactFitAtTheBoundaries_isAccepted() throws Exception {
        Setup s = setup();

        assertEquals(200, book(s, "09:00").status(), "starts exactly when work starts");
        assertEquals(200, book(s, "17:00").status(), "ends exactly when work ends");
    }

    // ------------------------------------------------------ schedule refusals

    @Test
    void refused_beforeOpening_afterClosing_andWhenTheServiceDoesNotFit() throws Exception {
        Setup s = setup();

        assertRefused(book(s, "08:30"), "рабочее время");
        assertRefused(book(s, "17:30"), "рабочее время");   // 17:30-18:30 sticks out
        assertRefused(book(s, "18:00"), "рабочее время");
        assertEquals(0, appointmentRepository.findByMaster_IdOrderByStartTimeAsc(s.master().getId()).size());
    }

    @Test
    void refused_onADayTheMasterDoesNotWork() throws Exception {
        Setup s = setup();   // only the weekday of `day` is configured

        Response response = postJson("/api/appointments", s.owner(),
                appointmentJson(s.client(), s.master(), s.service().getId(), day.plusDays(1).atTime(10, 0)));

        assertRefused(response, "не работает в этот день");
    }

    @Test
    void refused_duringTimeOff_andAcrossALunchBreak() throws Exception {
        Setup s = setup();
        assertEquals(201, postJson("/api/masters/" + s.master().getId() + "/time-off", s.owner(),
                "{\"startAt\":\"" + day + "T12:00:00\",\"endAt\":\"" + day + "T13:00:00\",\"type\":\"BREAK\"}").status());

        assertRefused(book(s, "12:00"), "нерабочий период");
        assertRefused(book(s, "11:30"), "нерабочий период");     // 11:30-12:30 runs into the break
        assertEquals(200, book(s, "11:00").status(), "11:00-12:00 ends exactly when the break starts");
        assertEquals(200, book(s, "13:00").status(), "13:00 starts exactly when the break ends");
    }

    @Test
    void refused_acrossTheGapBetweenTwoWorkingIntervals() throws Exception {
        String owner = tokenFor(createUser(Role.OWNER));
        Master master = createMaster(uniqueEmail("m"));
        Client client = createClient(uniqueEmail("c"));
        cleanAppointmentsOf(master);
        BeautyService service = createService("IT Gap", "100.00", 60);
        link(master, service, null, null);
        workOnly(master, day, "09:00", "13:00");
        workOnly(master, day, "14:00", "18:00");

        Response across = postJson("/api/appointments", owner,
                appointmentJson(client, master, service.getId(), at("12:30")));   // 12:30-13:30

        assertRefused(across, "рабочее время");
        assertTrue(across.body().contains("09:00–13:00, 14:00–18:00"), "message shows working time: " + across.body());
    }

    @Test
    void refused_inThePast_orWithSecondsInTheTime() throws Exception {
        Setup s = setup();

        Response past = postJson("/api/appointments", s.owner(),
                appointmentJson(s.client(), s.master(), s.service().getId(), LocalDateTime.now().minusDays(2)));
        assertRefused(past, "прошедшее");

        Response seconds = postJson("/api/appointments", s.owner(),
                "{\"clientId\":" + s.client().getId() + ",\"masterId\":" + s.master().getId()
                        + ",\"serviceId\":" + s.service().getId() + ",\"startTime\":\"" + day + "T10:00:30\"}");
        assertEquals(400, seconds.status(), seconds.body());
    }

    // ------------------------------------------------------ overlap refusals

    @Test
    void refused_whenOverlappingAnotherAppointment_butTouchingIsFine() throws Exception {
        Setup s = setup();
        assertEquals(200, book(s, "11:00").status());     // 11:00-12:00

        assertRefused(book(s, "11:00"), "занят");           // same start
        assertRefused(book(s, "10:30"), "занят");           // 10:30-11:30 overlaps the beginning
        assertRefused(book(s, "11:30"), "занят");           // 11:30-12:30 overlaps the end
        assertEquals(200, book(s, "10:00").status(), "ends exactly when the other starts");
        assertEquals(200, book(s, "12:00").status(), "starts exactly when the other ends");
    }

    @Test
    void aCanceledAppointment_freesTheTime() throws Exception {
        Setup s = setup();
        assertEquals(200, book(s, "11:00").status());
        Appointment first = appointmentRepository.findByMaster_IdOrderByStartTimeAsc(s.master().getId()).get(0);
        first.setStatus(AppointmentStatus.CANCELED);
        appointmentRepository.save(first);

        assertEquals(200, book(s, "11:00").status(), "a canceled slot can be booked again");
    }

    @Test
    void differentMasters_doNotBlockEachOther() throws Exception {
        Setup s = setup();
        Master second = createMaster(uniqueEmail("m2"));
        cleanAppointmentsOf(second);
        link(second, s.service(), null, null);
        workOnly(second, day, "09:00", "18:00");

        assertEquals(200, book(s, "11:00").status());
        Response other = postJson("/api/appointments", s.owner(),
                appointmentJson(s.client(), second, s.service().getId(), at("11:00")));
        assertEquals(200, other.status(), other.body());
    }

    // ---------------------------------------------------- catalog refusals

    @Test
    void refused_whenTheMasterDoesNotPerformTheService_orItIsDisabled() throws Exception {
        Setup s = setup();

        BeautyService notLinked = createService("IT Not linked", "100.00", 30);
        Response notPerformed = postJson("/api/appointments", s.owner(),
                appointmentJson(s.client(), s.master(), notLinked.getId(), at("10:00")));
        assertRefused(notPerformed, "не оказывает");

        BeautyService archived = createService("IT Archived", "100.00", 30);
        link(s.master(), archived, null, null);
        archived.setActive(false);
        serviceRepository.save(archived);
        assertRefused(postJson("/api/appointments", s.owner(),
                appointmentJson(s.client(), s.master(), archived.getId(), at("10:00"))), "отключена");

        assertEquals(0, appointmentRepository.findByMaster_IdOrderByStartTimeAsc(s.master().getId()).size());
    }

    @Test
    void missingEntities_are404_andMissingFields_are400() throws Exception {
        Setup s = setup();
        long missing = 987654321L;

        assertEquals(404, postJson("/api/appointments", s.owner(),
                appointmentJson(s.client(), s.master(), missing, at("10:00"))).status(), "service");
        assertEquals(404, postJson("/api/appointments", s.owner(),
                "{\"clientId\":" + s.client().getId() + ",\"masterId\":" + missing + ",\"serviceId\":"
                        + s.service().getId() + ",\"startTime\":\"" + iso(at("10:00")) + "\"}").status(), "master");
        assertEquals(404, postJson("/api/appointments", s.owner(),
                "{\"clientId\":" + missing + ",\"masterId\":" + s.master().getId() + ",\"serviceId\":"
                        + s.service().getId() + ",\"startTime\":\"" + iso(at("10:00")) + "\"}").status(), "client");

        s.client().setDeleted(true);
        clientRepository.save(s.client());
        assertEquals(404, book(s, "10:00").status(), "deleted client");

        assertEquals(400, postJson("/api/appointments", s.owner(), "{}").status());
        assertEquals(400, postJson("/api/appointments", s.owner(),
                appointmentJson(s.client(), s.master(), null, at("10:00"))).status(), "serviceId is required");
        assertEquals(400, postJson("/api/appointments", s.owner(), "{\"clientId\":\"x\"}").status(), "wrong type");
    }

    // ----------------------------------------------------------------- roles

    @Test
    void onlyOwnerAndAdminMayCreateAppointments() throws Exception {
        Setup s = setup();
        String body = appointmentJson(s.client(), s.master(), s.service().getId(), at("10:00"));

        assertEquals(403, postJson("/api/appointments", tokenFor(createUser(Role.MASTER)), body).status());
        assertEquals(403, postJson("/api/appointments", tokenFor(createUser(Role.CLIENT)), body).status());
        assertEquals(401, postJson("/api/appointments", null, body).status());
        assertEquals(200, postJson("/api/appointments", tokenFor(createUser(Role.ADMIN)), body).status());
    }

    // ----------------------------------------------------------- concurrency

    private int[] raceAgainstEachOther(Setup s, List<String> starts) throws Exception {
        int threads = starts.size();
        List<Client> clients = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            clients.add(createClient(uniqueEmail("cc" + i)));
        }

        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Response>> results = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            final int index = i;
            results.add(pool.submit(() -> {
                ready.countDown();
                go.await();
                return postJson("/api/appointments", s.owner(),
                        appointmentJson(clients.get(index), s.master(), s.service().getId(), at(starts.get(index))));
            }));
        }

        ready.await();
        go.countDown();

        int ok = 0;
        int busy = 0;
        for (Future<Response> future : results) {
            Response response = future.get();
            if (response.status() == 200) {
                ok++;
            } else if (response.status() == 409 && response.body().contains("занят")) {
                busy++;
            } else {
                throw new AssertionError("unexpected response " + response.status() + ": " + response.body());
            }
        }
        pool.shutdown();
        return new int[]{ok, busy};
    }

    @Test
    void overlappingBookings_ofTheSameMaster_onlyOneWins_underConcurrency() throws Exception {
        Setup s = setup();

        // different start minutes, all overlapping: the "same start" unique index cannot be what saves us
        int[] result = raceAgainstEachOther(s,
                List.of("14:00", "14:05", "14:10", "14:15", "14:20", "14:25", "14:30", "14:35"));

        assertEquals(1, result[0], "exactly one booking may win");
        assertEquals(7, result[1], "all others must be told the master is busy");
        assertEquals(1, appointmentRepository.findByMaster_IdOrderByStartTimeAsc(s.master().getId()).size());
    }

    @Test
    void identicalBookings_onlyOneWins_underConcurrency() throws Exception {
        Setup s = setup();

        int[] result = raceAgainstEachOther(s, List.of("15:00", "15:00", "15:00", "15:00", "15:00", "15:00"));

        assertEquals(1, result[0]);
        assertEquals(5, result[1]);
        assertEquals(1, appointmentRepository.findByMaster_IdOrderByStartTimeAsc(s.master().getId()).size());
    }

    @Test
    void nonOverlappingBookings_allSucceed_underConcurrency() throws Exception {
        Setup s = setup();

        int[] result = raceAgainstEachOther(s, List.of("09:00", "10:00", "11:00", "12:00", "13:00", "14:00"));

        assertEquals(6, result[0], "different hours of one master do not exclude each other");
        assertEquals(0, result[1]);
    }
}
