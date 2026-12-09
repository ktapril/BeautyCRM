package ru.angeliclik.crm.config;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The application's own guard is fail-closed: no valid requirement means no start. */
class DatabaseTargetGuardTest {

    private static final String REAL = "jdbc:mysql://localhost:3306/beauty_crm?useSSL=false&serverTimezone=UTC";
    private static final String TEST = "jdbc:mysql://localhost:3306/beauty_crm_flyway_test?useSSL=false";

    // ------------------------------------------------------- requirement given?

    @Test
    void emptyRequirement_isRejected() {
        assertNotNull(DatabaseTargetGuard.problem(TEST, ""));
        assertNotNull(DatabaseTargetGuard.problem(TEST, "   "));
        assertNotNull(DatabaseTargetGuard.problem(TEST, "\t"));
        assertFalse(DatabaseTargetGuard.isAllowed(TEST, ""));
    }

    @Test
    void missingRequirement_isRejected() {
        String problem = DatabaseTargetGuard.problem(TEST, null);

        assertNotNull(problem);
        assertTrue(problem.contains("APP_REQUIRE_DB_NAME"), problem);
        assertFalse(DatabaseTargetGuard.isAllowed(TEST, null));
    }

    @Test
    void tooShortRequirement_isRejected() {
        assertNotNull(DatabaseTargetGuard.problem(TEST, "t"));
        assertNotNull(DatabaseTargetGuard.problem(TEST, "_t"));
        assertNull(DatabaseTargetGuard.problem(TEST, "_test"));
    }

    // ------------------------------------------------------- database name rule

    @Test
    void realDatabase_isRejected_whenTestIsRequired() {
        String problem = DatabaseTargetGuard.problem(REAL, "_test");

        assertNotNull(problem);
        assertTrue(problem.contains("beauty_crm"), problem);
        assertFalse(DatabaseTargetGuard.isAllowed(REAL, "_test"));
    }

    @Test
    void testDatabase_isAllowed_whenTestIsRequired() {
        assertNull(DatabaseTargetGuard.problem(TEST, "_test"));
        assertTrue(DatabaseTargetGuard.isAllowed(TEST, "_test"));
    }

    @Test
    void theRealDatabaseCanBeUsedOnlyByNamingItExplicitly() {
        assertTrue(DatabaseTargetGuard.isAllowed(REAL, "beauty_crm"));
        assertFalse(DatabaseTargetGuard.isAllowed(REAL, "beauty_crm_prod"));
    }

    @Test
    void check_isCaseInsensitive() {
        assertNull(DatabaseTargetGuard.problem("jdbc:mysql://localhost:3306/BEAUTY_CRM_FLYWAY_TEST", "_test"));
        assertNull(DatabaseTargetGuard.problem(TEST, "_TEST"));
        assertNull(DatabaseTargetGuard.problem("jdbc:mysql://localhost:3306/Beauty_Crm_Flyway_Test", "  _TeSt  "));
        assertNotNull(DatabaseTargetGuard.problem("jdbc:mysql://localhost:3306/BEAUTY_CRM", "_TEST"));
    }

    // ----------------------------------------------------------- malformed URLs

    @Test
    void invalidOrEmptyJdbcUrl_isRejected() {
        String[] bad = {
                null, "", "   ",
                "not a url",
                "mysql://localhost:3306/beauty_crm_test",          // no jdbc: prefix
                "jdbc:mysql://localhost:3306",                      // no database
                "jdbc:mysql://localhost:3306/",                     // empty database
                "jdbc:mysql:///beauty_crm_test",                    // no host
                "jdbc:mysql://localhost:3306/?useSSL=false",        // empty database before parameters
                "jdbc:postgresql://localhost:5432/beauty_crm_test", // not MySQL
                "jdbc:mysql://localhost:3306/beauty crm_test",      // space in database name
        };

        for (String url : bad) {
            String problem = DatabaseTargetGuard.problem(url, "_test");
            assertNotNull(problem, "must be rejected: " + url);
            assertEquals("", DatabaseTargetGuard.databaseName(url), "no database name for: " + url);
        }
    }

    @Test
    void wellFormedUrls_areParsed() {
        assertEquals("beauty_crm", DatabaseTargetGuard.databaseName(REAL));
        assertEquals("beauty_crm_flyway_test", DatabaseTargetGuard.databaseName(TEST));
        assertEquals("db_test", DatabaseTargetGuard.databaseName("jdbc:mysql://h1:3306,h2:3306/db_test"));
        assertEquals("db_test", DatabaseTargetGuard.databaseName("  jdbc:mariadb://host/db_test  "));
        assertEquals("beauty_crm_flyway_test", DatabaseTargetGuard.databaseName("jdbc:mysql://localhost:3306/beauty_crm_flyway_test"));
    }

    // -------------------------------------------------------------------- secrets

    @Test
    void messagesNeverContainTheUrlOrCredentials() {
        String url = "jdbc:mysql://appuser:Sup3rSecret@db.internal:3306/beauty_crm?user=root&password=Sup3rSecret";

        for (String problem : new String[]{
                DatabaseTargetGuard.problem(url, "_test"),   // wrong database
                DatabaseTargetGuard.problem(url, ""),        // no requirement
                DatabaseTargetGuard.problem("jdbc:mysql://appuser:Sup3rSecret@db.internal", "_test")}) {   // malformed
            assertNotNull(problem);
            assertFalse(problem.contains("Sup3rSecret"), problem);
            assertFalse(problem.contains("appuser"), problem);
            assertFalse(problem.contains("db.internal"), problem);
        }
    }
}
