-- Sliding-door and sliding-screen wheels: 5 products.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/13_sliding_wheels.sql
-- SKU: SP-WHLS-* ล้อบานเลื่อน (BRG แบริ่ง, GO get on, GO2 แฝด get on; GN ป้ายเขียว, RD ป้ายแดง),
--      SP-WHLSC-* ล้อมุ้งบานเลื่อน (STD ปกติ, PRM อย่างดี).
-- "get on" also gets the Thai spelling as an alias, so typing either finds it.
-- Safe to run again: existing SKUs get the name, unit and aliases from this file.

BEGIN;

INSERT INTO products (sku, name_th, unit, aliases) VALUES
    ('SP-WHLS-BRG-GN', 'ล้อบานเลื่อน แบริ่ง ป้ายเขียว', 'ตัว', ''),
    ('SP-WHLS-GO-RD', 'ล้อบานเลื่อน get on ป้ายแดง', 'ตัว', 'เก็ตออน'),
    ('SP-WHLS-GO2-RD', 'ล้อบานเลื่อน แฝด get on ป้ายแดง', 'ตัว', 'เก็ตออน'),
    ('SP-WHLSC-STD', 'ล้อมุ้งบานเลื่อน ปกติ', 'ตัว', ''),
    ('SP-WHLSC-PRM', 'ล้อมุ้งบานเลื่อน อย่างดี', 'ตัว', '')
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit    = EXCLUDED.unit,
        aliases = EXCLUDED.aliases;

COMMIT;
