-- =====================================================================
-- V2: salons (multi-salon ready) + salon_id on masters and clients.
--
-- One default salon is created and every existing master/client is
-- attached to it. The application stays "single salon" for now, but the
-- data model no longer blocks adding more salons later.
--
-- NOTE: MySQL DDL is not transactional. If a migration fails half-way,
-- restore the backup (or fix manually) and run `flyway repair`.
-- =====================================================================

CREATE TABLE `salons` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `address` varchar(255) DEFAULT NULL,
  `phone` varchar(30) DEFAULT NULL,
  `email` varchar(150) DEFAULT NULL,
  `timezone` varchar(50) NOT NULL DEFAULT 'Europe/Moscow',
  `slot_step_minutes` int NOT NULL DEFAULT 30,
  `min_cancel_hours` int NOT NULL DEFAULT 24,
  `active` bit(1) NOT NULL DEFAULT b'1',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  CONSTRAINT `chk_salons_slot_step` CHECK (`slot_step_minutes` IN (5, 10, 15, 20, 30, 60)),
  CONSTRAINT `chk_salons_cancel_hours` CHECK (`min_cancel_hours` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `salons` (`name`) VALUES ('Angel Face');

-- masters -> salon
ALTER TABLE `masters` ADD COLUMN `salon_id` bigint NULL;
UPDATE `masters` SET `salon_id` = (SELECT MIN(`id`) FROM `salons`);
ALTER TABLE `masters`
  MODIFY COLUMN `salon_id` bigint NOT NULL,
  ADD KEY `idx_masters_salon` (`salon_id`),
  ADD CONSTRAINT `fk_masters_salon` FOREIGN KEY (`salon_id`) REFERENCES `salons` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- clients -> salon
ALTER TABLE `clients` ADD COLUMN `salon_id` bigint NULL;
UPDATE `clients` SET `salon_id` = (SELECT MIN(`id`) FROM `salons`);
ALTER TABLE `clients`
  MODIFY COLUMN `salon_id` bigint NOT NULL,
  ADD KEY `idx_clients_salon` (`salon_id`),
  ADD CONSTRAINT `fk_clients_salon` FOREIGN KEY (`salon_id`) REFERENCES `salons` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;
