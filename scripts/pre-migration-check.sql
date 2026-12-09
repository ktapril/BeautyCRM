-- Run BEFORE the first start with Flyway, on your real database:
--   mysql -u <user> -p <database> -e "source scripts/pre-migration-check.sql"
--   (PowerShell has no "<" redirection, so use "source")
-- Every query below must return 0 rows. Otherwise fix the data first,
-- because migration V5 adds constraints that such rows would violate.

-- 1) statuses that are not in the allowed list (V5 upper-cases them and
--    maps CANCELLED -> CANCELED, anything else would make V5 fail)
SELECT id, status FROM appointments
 WHERE UPPER(status) NOT IN ('SCHEDULED','CONFIRMED','COMPLETED','CANCELED','CANCELLED','NO_SHOW');

-- 2) appointments whose end is not after the start
SELECT id, start_time, end_time FROM appointments WHERE end_time <= start_time;

-- 3) the same master booked twice at exactly the same start (active ones)
SELECT master_id, start_time, COUNT(*) AS cnt FROM appointments
 WHERE UPPER(status) NOT IN ('CANCELED','CANCELLED')
 GROUP BY master_id, start_time HAVING COUNT(*) > 1;
