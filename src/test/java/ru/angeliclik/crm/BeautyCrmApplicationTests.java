package ru.angeliclik.crm;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.context.SpringBootTest;

// Starts the whole context, i.e. connects to the database and runs Flyway migrations.
// The extension refuses to do that unless the target is a confirmed test database.
@ExtendWith(TestDatabaseGuardExtension.class)
@SpringBootTest
class BeautyCrmApplicationTests {

	@Test
	void contextLoads() {
	}

}
