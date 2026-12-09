-- =====================================================================
-- V5: appointments become catalog-aware and keep history.
--
-- Snapshot columns (filled when the appointment is created):
--   service_name      (already exists) - name of the service at booking time
--   price             - price at booking time (NULL for legacy rows: unknown)
--   duration_minutes  - duration at booking time
--   service_id        - link to the catalog (nullable for legacy rows)
-- Later changes to the catalog never change past appointments.
--
-- Also:
--   * status is restricted to a fixed set of values
--   * end_time must be after start_time
--   * a unique "safety net" against two active bookings with the same
--     start for one master (the application additionally locks the master
--     row to prevent overlapping, not only identical, bookings)
--   * index for visit history of a client
-- =====================================================================

ALTER TABLE `appointments`
  ADD COLUMN `service_id` bigint NULL,
  ADD COLUMN `price` decimal(10,2) NULL,
  ADD COLUMN `duration_minutes` int NULL,
  ADD COLUMN `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);

UPDATE `appointments`
   SET `duration_minutes` = TIMESTAMPDIFF(MINUTE, `start_time`, `end_time`);

-- normalise status spelling before the CHECK is added
UPDATE `appointments` SET `status` = UPPER(`status`);
UPDATE `appointments` SET `status` = 'CANCELED' WHERE `status` = 'CANCELLED';

ALTER TABLE `appointments`
  MODIFY COLUMN `duration_minutes` int NOT NULL,
  ADD CONSTRAINT `chk_appointments_status`
    CHECK (`status` IN ('SCHEDULED','CONFIRMED','COMPLETED','CANCELED','NO_SHOW')),
  ADD CONSTRAINT `chk_appointments_range` CHECK (`end_time` > `start_time`),
  ADD CONSTRAINT `chk_appointments_duration` CHECK (`duration_minutes` > 0),
  ADD CONSTRAINT `chk_appointments_price` CHECK (`price` IS NULL OR `price` >= 0),
  ADD KEY `idx_appointments_service` (`service_id`),
  ADD CONSTRAINT `fk_appointments_service` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Safety net: not mapped in JPA, maintained by MySQL.
-- NULL for canceled appointments, so a canceled slot can be booked again.
ALTER TABLE `appointments`
  ADD COLUMN `active_slot_start` datetime(6)
    GENERATED ALWAYS AS (CASE WHEN `status` = 'CANCELED' THEN NULL ELSE `start_time` END) VIRTUAL,
  ADD UNIQUE KEY `uk_appointments_master_active_slot` (`master_id`,`active_slot_start`);

-- Visit history of a client; replaces the single-column FK index.
ALTER TABLE `appointments`
  ADD KEY `idx_appointments_client_start` (`client_id`,`start_time`);
