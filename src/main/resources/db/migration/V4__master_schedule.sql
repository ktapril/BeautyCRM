-- =====================================================================
-- V4: master schedule.
--
--   working_hours - weekly template. weekday: 1 = Monday ... 7 = Sunday
--                   (ISO, same as java.time.DayOfWeek.getValue()).
--                   Several rows per weekday are allowed, which is how a
--                   regular lunch break is modelled:
--                   09:00-13:00 and 14:00-18:00 => break 13:00-14:00.
--   time_off      - one-off exceptions that REMOVE availability:
--                   day off, vacation, sick leave, one-off break.
--
-- Free slots are never stored. They are computed on request:
--   working_hours for the date - time_off - active appointments.
-- =====================================================================

CREATE TABLE `working_hours` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `master_id` bigint NOT NULL,
  `weekday` int NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_working_hours_start` (`master_id`,`weekday`,`start_time`),
  CONSTRAINT `chk_working_hours_weekday` CHECK (`weekday` BETWEEN 1 AND 7),
  CONSTRAINT `chk_working_hours_range` CHECK (`end_time` > `start_time`),
  CONSTRAINT `fk_working_hours_master` FOREIGN KEY (`master_id`) REFERENCES `masters` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `time_off` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `master_id` bigint NOT NULL,
  `start_at` datetime(6) NOT NULL,
  `end_at` datetime(6) NOT NULL,
  `type` varchar(20) NOT NULL,
  `reason` varchar(255) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_time_off_master_period` (`master_id`,`start_at`,`end_at`),
  CONSTRAINT `chk_time_off_range` CHECK (`end_at` > `start_at`),
  CONSTRAINT `chk_time_off_type` CHECK (`type` IN ('DAY_OFF','VACATION','SICK_LEAVE','BREAK','OTHER')),
  CONSTRAINT `fk_time_off_master` FOREIGN KEY (`master_id`) REFERENCES `masters` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
