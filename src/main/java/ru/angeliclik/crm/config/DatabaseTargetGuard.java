package ru.angeliclik.crm.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationEnvironmentPreparedEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;

import java.util.Collections;
import java.util.Set;
import java.util.WeakHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Protects against starting the application (and therefore running Flyway
 * migrations) on the wrong database. FAIL-CLOSED: without a valid requirement
 * the application does not start.
 *
 * Rules (all must hold, otherwise startup is aborted):
 *  1. APP_REQUIRE_DB_NAME (property app.require-db-name-contains) must be set,
 *     must not be blank and must have at least {@value #MIN_REQUIREMENT_LENGTH} characters.
 *  2. spring.datasource.url must be a well-formed MySQL/MariaDB JDBC URL with a database name.
 *  3. That database name must contain the required text (case-insensitive).
 *
 * Example: test environment APP_REQUIRE_DB_NAME=_test, real environment APP_REQUIRE_DB_NAME=beauty_crm.
 *
 * When it runs: on ApplicationEnvironmentPreparedEvent, i.e. right after the configuration is
 * loaded and BEFORE the application context, the DataSource and Flyway are created. A failed check
 * throws, so no connection is opened and no migration can run. It is registered in
 * META-INF/spring.factories (applies to spring-boot:run, java -jar and @SpringBootTest) and,
 * as a second line of defence, in BeautyCrmApplication.main.
 *
 * Only the database NAME is logged or put into messages: never the URL, user or password.
 */
public class DatabaseTargetGuard
        implements ApplicationListener<ApplicationEnvironmentPreparedEvent>, Ordered {

    static final int MIN_REQUIREMENT_LENGTH = 3;

    private static final Logger log = LoggerFactory.getLogger(DatabaseTargetGuard.class);

    /** jdbc:mysql://host[:port][,host2...]/database[?parameters] */
    private static final Pattern JDBC_URL =
            Pattern.compile("^jdbc:(?:mysql|mariadb)://([^/?#\\s]+)/([A-Za-z0-9_$.\\-]+)(?:\\?.*)?$");

    /** Environments that were already checked (the guard may be registered twice; check once). */
    private static final Set<ConfigurableEnvironment> CHECKED =
            Collections.synchronizedSet(Collections.newSetFromMap(new WeakHashMap<>()));

    @Override
    public void onApplicationEvent(ApplicationEnvironmentPreparedEvent event) {
        ConfigurableEnvironment environment = event.getEnvironment();

        if (!CHECKED.add(environment)) {
            return;
        }

        String url = environment.getProperty("spring.datasource.url", "");
        String required = environment.getProperty("app.require-db-name-contains", "");

        log.warn("Database target: '{}'", databaseName(url));

        String problem = problem(url, required);
        if (problem != null) {
            // aborts the start before the DataSource and Flyway are created
            throw new IllegalStateException("Запуск остановлен: " + problem);
        }
    }

    /**
     * @return null if it is safe to start, otherwise a description of the problem.
     *         The text contains at most the database name, never the URL or credentials.
     */
    public static String problem(String jdbcUrl, String required) {
        if (required == null || required.isBlank()) {
            return "не задана переменная APP_REQUIRE_DB_NAME (например _test для тестовой базы)";
        }

        String requirement = required.trim();
        if (requirement.length() < MIN_REQUIREMENT_LENGTH) {
            return "APP_REQUIRE_DB_NAME слишком короткий (минимум " + MIN_REQUIREMENT_LENGTH + " символа)";
        }

        String database = databaseName(jdbcUrl);
        if (database.isEmpty()) {
            return "DB_URL отсутствует или имеет неверный формат (ожидается jdbc:mysql://хост:порт/база)";
        }

        if (!database.toLowerCase().contains(requirement.toLowerCase())) {
            return "имя базы данных '" + database + "' не содержит '" + requirement
                    + "' (APP_REQUIRE_DB_NAME). Проверьте DB_URL";
        }

        return null;
    }

    public static boolean isAllowed(String jdbcUrl, String required) {
        return problem(jdbcUrl, required) == null;
    }

    /**
     * jdbc:mysql://localhost:3306/beauty_crm?useSSL=false -> beauty_crm.
     * Returns "" for null, blank or malformed URLs (other drivers, missing host or database).
     */
    public static String databaseName(String jdbcUrl) {
        if (jdbcUrl == null) {
            return "";
        }

        Matcher matcher = JDBC_URL.matcher(jdbcUrl.trim());
        return matcher.matches() ? matcher.group(2) : "";
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }
}
