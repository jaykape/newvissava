-- Old bill numbers (เลขที่บิลเก่า): the number written on a paper bill from before this system, e.g. 091/2453.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/23_bill_old_id.sql
-- Safe to rerun. A fresh setup does not need it (01_schema.sql has it).
-- Optional (NULL when none), digits and slashes only, and never on two bills (or two purchases).

BEGIN;

ALTER TABLE bills ADD COLUMN IF NOT EXISTS old_id TEXT CHECK (old_id ~ '^[0-9]+(/[0-9]+)*$');
CREATE UNIQUE INDEX IF NOT EXISTS bills_old_id_key ON bills (old_id);

ALTER TABLE purchases ADD COLUMN IF NOT EXISTS old_id TEXT CHECK (old_id ~ '^[0-9]+(/[0-9]+)*$');
CREATE UNIQUE INDEX IF NOT EXISTS purchases_old_id_key ON purchases (old_id);

COMMIT;
