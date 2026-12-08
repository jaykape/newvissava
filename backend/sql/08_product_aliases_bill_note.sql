-- Migration for a database made with an older 01_schema.sql:
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/08_product_aliases_bill_note.sql
-- Adds products.aliases (other names, one string, searched by "contains") and bills.note
-- (a comment on the bill). Keeps all data. Safe to run again.
-- A fresh setup does not need this file: 01_schema.sql already has both columns.

BEGIN;

ALTER TABLE products ADD COLUMN IF NOT EXISTS aliases TEXT NOT NULL DEFAULT '';
ALTER TABLE bills    ADD COLUMN IF NOT EXISTS note    TEXT NOT NULL DEFAULT '';

COMMIT;
