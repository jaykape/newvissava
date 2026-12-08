-- Inside-fit rubber feet by size, plus the two winged products.
-- Existing SKUs are updated in place so bill history stays attached.
-- Safe to run again.

BEGIN;

INSERT INTO products (sku, name_th, unit) VALUES
    ('SP-FTIN-5H', 'ขายาง 5 หุน สวมใน', 'ตัว'),
    ('SP-FTIN-6H', 'ขายาง 6 หุน สวมใน', 'ตัว'),
    ('SP-FTIN-8H', 'ขายาง 1 นิ้ว สวมใน', 'ตัว'),
    ('SP-FTIN-10H', 'ขายาง 1¼ นิ้ว สวมใน', 'ตัว'),
    ('SP-FTIN-12H', 'ขายาง 1½ นิ้ว สวมใน', 'ตัว'),
    ('SP-FTW-6H', 'ขายาง 6 หุน ปีก', 'ตัว'),
    ('SP-FTW-8H', 'ขายาง 1 นิ้ว ปีก', 'ตัว')
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit = EXCLUDED.unit;

COMMIT;
