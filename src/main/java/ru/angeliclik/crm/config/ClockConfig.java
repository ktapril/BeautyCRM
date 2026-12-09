package ru.angeliclik.crm.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

/**
 * One Clock for the whole application, in the salon's time zone.
 * Use LocalDateTime.now(clock) instead of LocalDateTime.now(): it no longer
 * depends on the time zone of the server the app is deployed to.
 * Later this can become a per-salon zone (salons.timezone).
 */
@Configuration
public class ClockConfig {

    @Bean
    public Clock clock(@Value("${app.timezone:Europe/Moscow}") String timezone) {
        return Clock.system(ZoneId.of(timezone));
    }
}
