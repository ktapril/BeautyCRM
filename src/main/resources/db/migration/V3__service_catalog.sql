-- =====================================================================
-- V3: service catalog.
--
--   service_categories  - grouping (Hair, Nails, Face ...)
--   services            - what the salon sells: CURRENT price/duration
--   master_services     - which master performs which service, with
--                         optional personal price/duration override
--
-- Historical price/duration are NOT read from this catalog: they are
-- copied into appointments at booking time (see V5).
-- Services are never hard-deleted: set active = 0 (archive) instead.
-- =====================================================================

CREATE TABLE `service_categories` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `salon_id` bigint NOT NULL,
  `name` varchar(100) NOT NULL,
  `sort_order` int NOT NULL DEFAULT 0,
  `active` bit(1) NOT NULL DEFAULT b'1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_service_categories_salon_name` (`salon_id`,`name`),
  CONSTRAINT `fk_service_categories_salon` FOREIGN KEY (`salon_id`) REFERENCES `salons` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `services` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `salon_id` bigint NOT NULL,
  `category_id` bigint DEFAULT NULL,
  `name` varchar(150) NOT NULL,
  `description` varchar(1000) DEFAULT NULL,
  `duration_minutes` int NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `sort_order` int NOT NULL DEFAULT 0,
  `active` bit(1) NOT NULL DEFAULT b'1',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_services_salon_name` (`salon_id`,`name`),
  KEY `idx_services_category` (`category_id`),
  CONSTRAINT `chk_services_duration` CHECK (`duration_minutes` > 0 AND `duration_minutes` <= 720),
  CONSTRAINT `chk_services_price` CHECK (`price` >= 0),
  CONSTRAINT `fk_services_salon` FOREIGN KEY (`salon_id`) REFERENCES `salons` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_services_category` FOREIGN KEY (`category_id`) REFERENCES `service_categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `master_services` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `master_id` bigint NOT NULL,
  `service_id` bigint NOT NULL,
  `custom_price` decimal(10,2) DEFAULT NULL,
  `custom_duration_minutes` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_master_services_pair` (`master_id`,`service_id`),
  KEY `idx_master_services_service` (`service_id`),
  CONSTRAINT `chk_master_services_price` CHECK (`custom_price` IS NULL OR `custom_price` >= 0),
  CONSTRAINT `chk_master_services_duration` CHECK (`custom_duration_minutes` IS NULL OR (`custom_duration_minutes` > 0 AND `custom_duration_minutes` <= 720)),
  CONSTRAINT `fk_master_services_master` FOREIGN KEY (`master_id`) REFERENCES `masters` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_master_services_service` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
