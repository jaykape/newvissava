-- มุ้งลวด frame strips: (เส้นประตู, เส้นหน้าต่าง) x (มีริม, ไม่มีริม) x (ขาว, อบ, ชา) = 12 products.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/10_screen_strips.sql
-- SKU: AL-<SCD door | SCW window>-<RM มีริม | NR ไม่มีริม>-<AN ขาว | WH อบ | TE ชา>.
-- Safe to run again: existing SKUs get the name and unit from this file.

BEGIN;

INSERT INTO products (sku, name_th, unit) VALUES
    ('AL-SCD-RM-AN', 'เส้นประตู มีริม ขาว', 'เส้น'),
    ('AL-SCD-RM-WH', 'เส้นประตู มีริม อบ', 'เส้น'),
    ('AL-SCD-RM-TE', 'เส้นประตู มีริม ชา', 'เส้น'),
    ('AL-SCD-NR-AN', 'เส้นประตู ไม่มีริม ขาว', 'เส้น'),
    ('AL-SCD-NR-WH', 'เส้นประตู ไม่มีริม อบ', 'เส้น'),
    ('AL-SCD-NR-TE', 'เส้นประตู ไม่มีริม ชา', 'เส้น'),
    ('AL-SCW-RM-AN', 'เส้นหน้าต่าง มีริม ขาว', 'เส้น'),
    ('AL-SCW-RM-WH', 'เส้นหน้าต่าง มีริม อบ', 'เส้น'),
    ('AL-SCW-RM-TE', 'เส้นหน้าต่าง มีริม ชา', 'เส้น'),
    ('AL-SCW-NR-AN', 'เส้นหน้าต่าง ไม่มีริม ขาว', 'เส้น'),
    ('AL-SCW-NR-WH', 'เส้นหน้าต่าง ไม่มีริม อบ', 'เส้น'),
    ('AL-SCW-NR-TE', 'เส้นหน้าต่าง ไม่มีริม ชา', 'เส้น')
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit    = EXCLUDED.unit;

-- The single-product AL-SCD / AL-SCW from 04_import_products.sql are replaced by the ones above;
-- remove them unless a bill uses them.
DELETE FROM products p
WHERE p.sku IN ('AL-SCD', 'AL-SCW')
  AND NOT EXISTS (SELECT 1 FROM bill_lines l WHERE l.product_id = p.id);

COMMIT;
