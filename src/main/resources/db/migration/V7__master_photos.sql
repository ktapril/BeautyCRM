-- =====================================================================
-- V7: photo for masters.
--
--   photo_url - URL of the master's profile photo, relative to the
--               application root (e.g. "/uploads/masters/{uuid}.jpg").
--               NULL means the master has no photo yet; the frontend
--               shows an initials placeholder in that case.
--
-- Mirrors the existing clients.photo_url column (V1) so the storage,
-- validation and display logic can be reused. Existing rows get NULL,
-- so nothing visible changes until a photo is uploaded.
--
-- NOTE: MySQL DDL is not transactional. If this migration fails
-- half-way, restore the backup and run `flyway repair`.
-- Keep this file ASCII-only (no Cyrillic), same convention as V1..V6.
-- =====================================================================

ALTER TABLE `masters`
    ADD COLUMN `photo_url` varchar(255) DEFAULT NULL;