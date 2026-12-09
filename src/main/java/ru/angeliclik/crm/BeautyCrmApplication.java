package ru.angeliclik.crm;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import ru.angeliclik.crm.config.DatabaseTargetGuard;

@SpringBootApplication
public class BeautyCrmApplication {

	public static void main(String[] args) {
		SpringApplication application = new SpringApplication(BeautyCrmApplication.class);
		// logs the database name and (optionally) refuses to start on the wrong database
		application.addListeners(new DatabaseTargetGuard());
		application.run(args);
	}

}
