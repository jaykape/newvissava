-- กลอนแบน (flat bolt) sold by the piece, the bag and the carton: 3 products.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/12_flat_bolts.sql
-- Each pack is its own product so it keeps its own price history (as with 06_rubber_03_packs.sql).
-- SKU: SP-BLTF (ตัว), SP-BLTF-BAG (ถุง), SP-BLTF-BOX (ลัง).
-- Safe to run again: existing SKUs get the name and unit from this file.

BEGIN;

INSERT INTO products (sku, name_th, unit) VALUES
    ('SP-BLTF', 'กลอนแบน ตัว', 'ตัว'),
    ('SP-BLTF-BAG', 'กลอนแบน ถุง', 'ถุง'),
    ('SP-BLTF-BOX', 'กลอนแบน ลัง', 'ลัง')
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit    = EXCLUDED.unit;

COMMIT;
