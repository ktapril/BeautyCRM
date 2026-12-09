package ru.angeliclik.crm;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import ru.angeliclik.crm.auth.JwtService;
import ru.angeliclik.crm.catalog.BeautyService;
import ru.angeliclik.crm.catalog.BeautyServiceRepository;
import ru.angeliclik.crm.catalog.MasterServiceLink;
import ru.angeliclik.crm.catalog.MasterServiceLinkRepository;
import ru.angeliclik.crm.repository.AppointmentRepository;
import ru.angeliclik.crm.schedule.WorkingHours;
import ru.angeliclik.crm.schedule.WorkingHoursRepository;
import ru.angeliclik.crm.schedule.TimeOffRepository;
import ru.angeliclik.crm.auth.Role;
import ru.angeliclik.crm.auth.User;
import ru.angeliclik.crm.auth.UserRepository;
import ru.angeliclik.crm.model.Client;
import ru.angeliclik.crm.model.Master;
import ru.angeliclik.crm.repository.ClientRepository;
import ru.angeliclik.crm.repository.MasterRepository;
import ru.angeliclik.crm.salon.SalonContext;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;


/**
 * Base for integration tests that talk to a REAL running server over HTTP.
 * (MockMvc cannot be used here: the "403 instead of 400" problem only exists
 * in a real servlet container, where errors are re-dispatched to /error.)
 *
 * SAFETY (fail-closed): these tests create and delete rows, so they run only on a
 * CONFIRMED test database. {@link TestDatabaseGuardExtension} checks the configuration before the
 * Spring context (and Flyway) is created; a second check below uses the values Spring actually
 * resolved. Both require APP_REQUIRE_DB_NAME (containing "test") and a database name that
 * contains it. Otherwise the tests FAIL with a clear message; they are never skipped silently.
 */
@ExtendWith(TestDatabaseGuardExtension.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
abstract class IntegrationTestBase {

    protected static final String PASSWORD = "Password-12345";

    @Value("${local.server.port}")
    protected int port;

    @Value("${spring.datasource.url}")
    private String datasourceUrl;

    @Value("${app.require-db-name-contains:}")
    private String requiredDatabaseName;

    @Autowired protected UserRepository userRepository;
    @Autowired protected MasterRepository masterRepository;
    @Autowired protected ClientRepository clientRepository;
    @Autowired protected JwtService jwtService;
    @Autowired protected PasswordEncoder passwordEncoder;
    @Autowired protected SalonContext salonContext;
    @Autowired protected BeautyServiceRepository serviceRepository;
    @Autowired protected MasterServiceLinkRepository linkRepository;
    @Autowired protected AppointmentRepository appointmentRepository;
    @Autowired protected WorkingHoursRepository workingHoursRepository;
    @Autowired protected TimeOffRepository timeOffRepository;

    private final HttpClient http = HttpClient.newHttpClient();
    private final List<Runnable> cleanup = new ArrayList<>();

    @BeforeEach
    void requireConfirmedTestDatabase() {
        String problem = TestDatabaseGuardExtension.problemFor(datasourceUrl, requiredDatabaseName);

        if (problem != null) {
            throw new IllegalStateException(
                    "Интеграционные тесты остановлены: " + problem + " (это значения, которые использует Spring)");
        }
    }

    /** Undo everything the test created: last created is removed first. */
    @AfterEach
    void cleanUp() {
        List<Runnable> actions = new ArrayList<>(cleanup);
        Collections.reverse(actions);
        for (Runnable action : actions) {
            try {
                action.run();
            } catch (RuntimeException ignored) {
                // best effort: a failed test may not have created everything
            }
        }
        cleanup.clear();
    }

    protected void onCleanup(Runnable action) {
        cleanup.add(action);
    }

    // ---------------------------------------------------------------- HTTP

    protected record Response(int status, String body) {}

    protected Response get(String path, String token) throws Exception {
        return call("GET", path, token, null, null);
    }

    protected Response postJson(String path, String token, String json) throws Exception {
        return call("POST", path, token, json, "application/json");
    }

    protected Response call(String method, String path, String token, String body, String contentType)
            throws Exception {
        HttpRequest.Builder builder = HttpRequest
                .newBuilder(URI.create("http://localhost:" + port + path));

        HttpRequest.BodyPublisher publisher = body == null
                ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8);

        builder.method(method, publisher);

        if (contentType != null) {
            builder.header("Content-Type", contentType);
        }
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }

        HttpResponse<String> response = http.send(
                builder.build(),
                HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8)
        );

        return new Response(response.statusCode(), response.body());
    }


    // ----------------------------------------------------- more HTTP helpers

    protected Response putJson(String path, String token, String json) throws Exception {
        return call("PUT", path, token, json, "application/json");
    }

    protected Response patchJson(String path, String token, String json) throws Exception {
        return call("PATCH", path, token, json, "application/json");
    }

    protected Response delete(String path, String token) throws Exception {
        return call("DELETE", path, token, null, null);
    }

    /** "id": 123 from a JSON response. */
    protected static long idOf(Response response) {
        Matcher matcher = Pattern.compile("\"id\"\\s*:\\s*(\\d+)").matcher(response.body());
        if (!matcher.find()) {
            throw new AssertionError("no id in response: " + response.status() + " " + response.body());
        }
        return Long.parseLong(matcher.group(1));
    }

    /** All "start":"HH:mm" values of an availability response, in order. */
    protected static List<String> slotStarts(Response response) {
        List<String> result = new ArrayList<>();
        Matcher matcher = Pattern.compile("\"start\"\\s*:\\s*\"(\\d\\d:\\d\\d)\"").matcher(response.body());
        while (matcher.find()) {
            result.add(matcher.group(1));
        }
        return result;
    }

    // ------------------------------------------------- catalog / schedule data

    protected static LocalDate futureDate() {
        return LocalDate.now().plusDays(14);
    }

    protected static String iso(LocalDateTime time) {
        return time.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
    }

    protected static String uniqueName(String prefix) {
        return prefix + " " + System.nanoTime();
    }

    protected BeautyService createService(String name, String price, int minutes) {
        BeautyService service = new BeautyService();
        service.setSalonId(salonContext.defaultSalonId());
        service.setName(uniqueName(name));
        service.setPrice(new BigDecimal(price));
        service.setDurationMinutes(minutes);
        BeautyService saved = serviceRepository.save(service);
        trackService(saved.getId());
        return saved;
    }

    /** Remove a service (and the appointments that point to it) after the test. */
    protected void trackService(long serviceId) {
        onCleanup(() -> {
            appointmentRepository.deleteAll(appointmentRepository.findAll().stream()
                    .filter(a -> Long.valueOf(serviceId).equals(a.getServiceId())).toList());
            serviceRepository.deleteById(serviceId);
        });
    }

    protected void link(Master master, BeautyService service, String customPrice, Integer customMinutes) {
        MasterServiceLink link = new MasterServiceLink();
        link.setMasterId(master.getId());
        link.setServiceId(service.getId());
        link.setCustomPrice(customPrice == null ? null : new BigDecimal(customPrice));
        link.setCustomDurationMinutes(customMinutes);
        MasterServiceLink saved = linkRepository.save(link);
        onCleanup(() -> linkRepository.deleteById(saved.getId()));
    }

    /** Every weekday, same hours. (Rows are removed with the master: ON DELETE CASCADE.) */
    protected void workEveryDay(Master master, String from, String to) {
        for (int weekday = 1; weekday <= 7; weekday++) {
            addWorkingHours(master, weekday, from, to);
        }
    }

    /** Only the weekday of {@code date}. */
    protected void workOnly(Master master, LocalDate date, String from, String to) {
        addWorkingHours(master, date.getDayOfWeek().getValue(), from, to);
    }

    protected WorkingHours addWorkingHours(Master master, int weekday, String from, String to) {
        WorkingHours row = new WorkingHours();
        row.setMasterId(master.getId());
        row.setWeekday(weekday);
        row.setStartTime(LocalTime.parse(from));
        row.setEndTime(LocalTime.parse(to));
        return workingHoursRepository.save(row);
    }

    /** Appointments must be removed BEFORE the master/client they point to. */
    protected void cleanAppointmentsOf(Master master) {
        onCleanup(() -> appointmentRepository.deleteAll(
                appointmentRepository.findByMaster_IdOrderByStartTimeAsc(master.getId())));
    }

    protected static String appointmentJson(Client client, Master master, Long serviceId, LocalDateTime start) {
        return "{\"clientId\":" + client.getId() + ",\"masterId\":" + master.getId()
                + (serviceId == null ? "" : ",\"serviceId\":" + serviceId)
                + ",\"startTime\":\"" + iso(start) + "\",\"notes\":\"it\"}";
    }

    // ------------------------------------------------------------- fixtures

    protected static String uniqueEmail(String prefix) {
        return "it-" + prefix + "-" + UUID.randomUUID() + "@test.local";
    }

    /** Verified, enabled user with the given role (MASTER/CLIENT get a profile card). */
    protected User createUser(Role role) {
        return createUser(role, true, true);
    }

    protected User createUser(Role role, boolean emailVerified, boolean enabled) {
        String email = uniqueEmail(role.name().toLowerCase());

        User user = new User();
        user.setFullName("IT " + role);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(PASSWORD));
        user.setRole(role);
        user.setEmailVerified(emailVerified);
        user.setEnabled(enabled);

        if (role == Role.MASTER) {
            Master master = createMaster(email);
            user.setMaster(master);
        }

        if (role == Role.CLIENT) {
            Client client = createClient(email);
            user.setClient(client);
        }

        User saved = userRepository.save(user);
        onCleanup(() -> userRepository.deleteById(saved.getId()));
        return saved;
    }

    protected Master createMaster(String email) {
        Master master = new Master();
        master.setFullName("IT Master");
        master.setEmail(email);
        master.setPhone("+7 (900) 000-00-00");
        master.setSalonId(salonContext.defaultSalonId());
        master.setDeleted(false);
        Master saved = masterRepository.save(master);
        onCleanup(() -> masterRepository.deleteById(saved.getId()));
        return saved;
    }

    protected Client createClient(String email) {
        Client client = new Client();
        client.setFullName("IT Client");
        client.setEmail(email);
        client.setPhone("+7 (900) 111-11-11");
        client.setSalonId(salonContext.defaultSalonId());
        client.setDeleted(false);
        Client saved = clientRepository.save(client);
        onCleanup(() -> clientRepository.deleteById(saved.getId()));
        return saved;
    }

    protected String tokenFor(User user) {
        return jwtService.generateToken(user);
    }
}
