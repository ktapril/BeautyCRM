package ru.angeliclik.crm;

import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.Map;
import java.util.function.UnaryOperator;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Integration tests may run only on a CONFIRMED test database (fail-closed). */
class TestDatabaseGuardExtensionTest {

    private static final String REAL = "jdbc:mysql://localhost:3306/beauty_crm";
    private static final String TEST = "jdbc:mysql://localhost:3306/beauty_crm_flyway_test";

    private static UnaryOperator<String> of(String... keyValues) {
        Map<String, String> map = new HashMap<>();
        for (int i = 0; i < keyValues.length; i += 2) {
            map.put(keyValues[i], keyValues[i + 1]);
        }
        return map::get;
    }

    private static final UnaryOperator<String> NOTHING = of();

    @Test
    void nothingConfigured_isRefused() {
        assertNotNull(TestDatabaseGuardExtension.problem(NOTHING, NOTHING));
    }

    @Test
    void missingOrEmptyRequirement_isRefused_evenForATestDatabase() {
        String missing = TestDatabaseGuardExtension.problem(NOTHING, of("DB_URL", TEST));
        assertNotNull(missing);
        assertTrue(missing.contains("APP_REQUIRE_DB_NAME"), missing);

        assertNotNull(TestDatabaseGuardExtension.problem(NOTHING, of("DB_URL", TEST, "APP_REQUIRE_DB_NAME", "")));
        assertNotNull(TestDatabaseGuardExtension.problem(NOTHING, of("DB_URL", TEST, "APP_REQUIRE_DB_NAME", "   ")));
    }

    @Test
    void urlNotSetExplicitly_isRefused_becauseTheApplicationDefaultIsTheRealDatabase() {
        String problem = TestDatabaseGuardExtension.problem(NOTHING, of("APP_REQUIRE_DB_NAME", "_test"));

        assertNotNull(problem);
        assertTrue(problem.contains("DB_URL"), problem);
    }

    @Test
    void realDatabase_isRefused_whenTestIsRequired() {
        assertNotNull(TestDatabaseGuardExtension.problem(NOTHING, of("DB_URL", REAL, "APP_REQUIRE_DB_NAME", "_test")));
    }

    @Test
    void confirmedTestDatabase_isAccepted() {
        assertNull(TestDatabaseGuardExtension.problem(NOTHING, of("DB_URL", TEST, "APP_REQUIRE_DB_NAME", "_test")));
    }

    @Test
    void check_isCaseInsensitive() {
        assertNull(TestDatabaseGuardExtension.problem(NOTHING,
                of("DB_URL", "jdbc:mysql://h/BEAUTY_CRM_FLYWAY_TEST", "APP_REQUIRE_DB_NAME", "_Test")));
    }

    @Test
    void requirementWithoutATestMarker_isRefused_soTheRealDatabaseCannotBeRequiredForTests() {
        String problem = TestDatabaseGuardExtension.problem(NOTHING, of("DB_URL", REAL, "APP_REQUIRE_DB_NAME", "beauty_crm"));

        assertNotNull(problem);
        assertTrue(problem.contains("test"), problem);
    }

    @Test
    void justTheWordTestSomewhereInTheUrlIsNotEnough() {
        // the database name contains "test", but the explicit requirement is something else
        assertNotNull(TestDatabaseGuardExtension.problem(NOTHING,
                of("DB_URL", "jdbc:mysql://h/contest_prod", "APP_REQUIRE_DB_NAME", "_stage")));
        // the word "test" in the host or the parameters, not in the database name
        assertNotNull(TestDatabaseGuardExtension.problem(NOTHING,
                of("DB_URL", "jdbc:mysql://test-server:3306/beauty_crm?x=test", "APP_REQUIRE_DB_NAME", "_test")));
    }

    @Test
    void invalidUrl_isRefused() {
        assertNotNull(TestDatabaseGuardExtension.problem(NOTHING, of("DB_URL", "garbage", "APP_REQUIRE_DB_NAME", "_test")));
        assertNotNull(TestDatabaseGuardExtension.problem(NOTHING, of("DB_URL", "jdbc:mysql://h:3306/", "APP_REQUIRE_DB_NAME", "_test")));
    }

    @Test
    void anOverrideThatPointsToTheRealDatabase_isRefused_evenIfDbUrlIsATestDatabase() {
        // Spring Boot would prefer SPRING_DATASOURCE_URL / -Dspring.datasource.url over DB_URL
        assertNotNull(TestDatabaseGuardExtension.problem(NOTHING,
                of("DB_URL", TEST, "SPRING_DATASOURCE_URL", REAL, "APP_REQUIRE_DB_NAME", "_test")));
        assertNotNull(TestDatabaseGuardExtension.problem(of("spring.datasource.url", REAL),
                of("DB_URL", TEST, "APP_REQUIRE_DB_NAME", "_test")));
    }

    @Test
    void systemPropertiesAreHonouredToo() {
        assertNull(TestDatabaseGuardExtension.problem(of("DB_URL", TEST, "APP_REQUIRE_DB_NAME", "_test"), NOTHING));
        assertNotNull(TestDatabaseGuardExtension.problem(of("DB_URL", TEST), NOTHING));
    }

    @Test
    void errorMessagesDoNotLeakCredentials() {
        String url = "jdbc:mysql://appuser:Sup3rSecret@db.internal:3306/beauty_crm?password=Sup3rSecret";

        String problem = TestDatabaseGuardExtension.problem(NOTHING, of("DB_URL", url, "APP_REQUIRE_DB_NAME", "_test"));

        assertNotNull(problem);
        assertFalse(problem.contains("Sup3rSecret"), problem);
    }
}
