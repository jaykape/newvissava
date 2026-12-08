-- Sack versions of the ยาง 03 rubber family: 1 กระสอบ = 30 ม้วน.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/06_rubber_03_packs.sql
-- Each is its own product, so a sack keeps its own price history (prices come from bills)
-- apart from the single-roll SP-RUB-03-BK / SP-RUB-03-GR.
-- Safe to run again: existing SKUs get the name and unit from this file.

BEGIN;

INSERT INTO products (sku, name_th, unit) VALUES
    ('SP-RUB-03-BK-SK30', 'ยาง 03 ดำ กระสอบ (30 ม้วน)', 'กระสอบ'),
    ('SP-RUB-03-GR-SK30', 'ยาง 03 เทา กระสอบ (30 ม้วน)', 'กระสอบ')
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit    = EXCLUDED.unit;

COMMIT;
