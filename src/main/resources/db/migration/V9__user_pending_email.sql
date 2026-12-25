-- =====================================================================
-- V9: pending email for email-change confirmation.
--
-- When a client requests an email change, the new address is stored in
-- pending_email and a confirmation link is sent. The user keeps logging
-- in with the OLD email until the link is clicked. Only then does the
-- new address become the primary one (in both users and clients).
--
-- NULL = no pending change. UNIQUE not required: at most one pending
-- address per user, enforced by the single-token rule in
-- email_verification_tokens (UNIQUE on user_id).
--
-- NOTE: MySQL DDL is not transactional. If this migration fails half-way,
-- restore the backup and run `flyway repair`.
-- Keep ASCII-only, same convention as V1..V8.
-- =====================================================================

ALTER TABLE `users`
    ADD COLUMN `pending_email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL;