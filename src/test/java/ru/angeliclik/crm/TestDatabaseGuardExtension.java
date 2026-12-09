package ru.angeliclik.crm;

import org.junit.jupiter.api.extension.ConditionEvaluationResult;
import org.junit.jupiter.api.extension.ExecutionCondition;
import org.junit.jupiter.api.extension.ExtensionContext;
import ru.angeliclik.crm.config.DatabaseTargetGuard;

import java.util.ArrayList;
import java.util.List;
import java.util.function.UnaryOperator;

/**
 * Stops every Spring test class BEFORE its application context (and therefore the
 * DataSource and Flyway migrations) is created, unless the target database is confirmed.
 *
 * JUnit evaluates execution conditions before the Spring extension builds the context,
 * so on a wrong or unconfirmed database nothing is connected and nothing is migrated.
 * An unconfirmed database is an ERROR, not a silent skip: a green build must never mean
 * "nothing was tested".
 *
 * Fail-closed rules for tests (stricter than the application's own guard):
 *  - APP_REQUIRE_DB_NAME must be set explicitly (environment or -D system property);
 *  - the required fragment itself must contain "test" (e.g. "_test"), so tests can never be
 *    pointed at the real database by "requiring" its name;
 *  - EVERY configured datasource URL (DB_URL, SPRING_DATASOURCE_URL, spring.datasource.url)
 *    must be a valid MySQL URL whose database name contains that fragment;
 *  - at least one URL must be configured explicitly: the application's default points to the
 *    real database, so an unset DB_URL is refused.
 */
public class TestDatabaseGuardExtension implements ExecutionCondition {

    @Override
    public ConditionEvaluationResult evaluateExecutionCondition(ExtensionContext context) {
        String problem = problem(System::getProperty, System::getenv);

        if (problem != null) {
            throw new IllegalStateException(
                    "Тесты остановлены до подключения к базе данных: " + problem
                            + ". Запускайте тесты через `npm run test:backend` (файл .env.test).");
        }

        return ConditionEvaluationResult.enabled("test database confirmed");
    }

    /** @return null when the configuration is a confirmed test database, otherwise the reason. */
    static String problem(UnaryOperator<String> systemProperties, UnaryOperator<String> environment) {
        String required = firstNonBlank(
                systemProperties.apply("app.require-db-name-contains"),
                systemProperties.apply("APP_REQUIRE_DB_NAME"),
                environment.apply("APP_REQUIRE_DB_NAME"));

        List<String> urls = new ArrayList<>();
        for (String candidate : new String[]{
                systemProperties.apply("spring.datasource.url"),
                environment.apply("SPRING_DATASOURCE_URL"),
                systemProperties.apply("DB_URL"),
                environment.apply("DB_URL")}) {
            if (candidate != null && !candidate.isBlank()) {
                urls.add(candidate);
            }
        }

        if (urls.isEmpty()) {
            return "DB_URL не задан явно (значение по умолчанию указывает на рабочую базу)";
        }

        for (String url : urls) {
            String problem = problemFor(url, required);
            if (problem != null) {
                return problem;
            }
        }
        return null;
    }

    /** One URL against one requirement, with the extra rule that tests need a "test" marker. */
    public static String problemFor(String jdbcUrl, String required) {
        String problem = DatabaseTargetGuard.problem(jdbcUrl, required);
        if (problem != null) {
            return problem;
        }

        if (!required.trim().toLowerCase().contains("test")) {
            return "для тестов APP_REQUIRE_DB_NAME должен содержать 'test' (например _test), получено '"
                    + required.trim() + "'";
        }
        return null;
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }
}
