-- =====================================================================
-- V6: salon settings editable from the CRM ("Settings" section).
--
--   description             - public "about the salon" text (nullable)
--   min_booking_lead_minutes - how long before a visit a NEW time may be
--                             picked. 0 = previous behaviour (any future
--                             minute). Applied on create, and on update
--                             only when the start time actually moves.
--
-- Nothing else is touched: appointments, working_hours, time_off, services
-- and all existing salon columns keep their values. Existing rows get
-- description = NULL and min_booking_lead_minutes = 0, so behaviour does
-- not change until an owner edits the settings.
--
-- NOTE: MySQL DDL is not transactional. Take a fresh backup first. If this
-- migration fails half-way, restore the backup and run `flyway repair`.
-- Keep this file ASCII-only (no Cyrillic), same convention as V1..V5.
-- =====================================================================

ALTER TABLE `salons`
    ADD COLUMN `description` varchar(1000) DEFAULT NULL,
    ADD COLUMN `min_booking_lead_minutes` int NOT NULL DEFAULT 0;

ALTER TABLE `salons`
    ADD CONSTRAINT `chk_salons_booking_lead`
        CHECK (`min_booking_lead_minutes` BETWEEN 0 AND 1440);