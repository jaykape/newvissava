-- products.printed_name (ชื่อในบิล): an optional name printed on PDFs instead of name_th. '' = print name_th.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/25_product_printed_name.sql
-- Safe to rerun. A fresh setup does not need it (01_schema.sql has it).

BEGIN;

ALTER TABLE products ADD COLUMN IF NOT EXISTS printed_name TEXT NOT NULL DEFAULT '';

COMMIT;
