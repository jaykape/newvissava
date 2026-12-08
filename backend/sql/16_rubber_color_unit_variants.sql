-- Expand every rubber size into black/gray/tea rolls and meters.
-- Existing uncolored roll SKUs are renamed to black rolls without changing their IDs.
-- Includes 05P as a distinct size; the 03 sack SKUs remain separate products.
-- Safe to run again.

BEGIN;

UPDATE products AS p
SET sku = m.new_sku
FROM (
    VALUES
        ('SP-RUB-01', 'SP-RUB-01-BK'),
        ('SP-RUB-04', 'SP-RUB-04-BK'),
        ('SP-RUB-05', 'SP-RUB-05-BK'),
        ('SP-RUB-05P', 'SP-RUB-05P-BK'),
        ('SP-RUB-07', 'SP-RUB-07-BK'),
        ('SP-RUB-08', 'SP-RUB-08-BK'),
        ('SP-RUB-10', 'SP-RUB-10-BK'),
        ('SP-RUB-13', 'SP-RUB-13-BK')
) AS m(old_sku, new_sku)
WHERE p.sku = m.old_sku;

WITH sizes(code) AS (
    VALUES ('01'), ('02'), ('03'), ('04'), ('05'), ('05P'),
           ('06'), ('07'), ('08'), ('10'), ('13')
),
colors(code, name_th) AS (
    VALUES ('BK', 'ดำ'), ('GR', 'เทา'), ('TE', 'ชา')
),
units(name_th, sku_suffix) AS (
    VALUES ('ม้วน', ''), ('เมตร', '-M')
)
INSERT INTO products (sku, name_th, unit)
SELECT
    'SP-RUB-' || sizes.code || '-' || colors.code || units.sku_suffix,
    'ยาง ' || sizes.code || ' ' || colors.name_th || ' ' || units.name_th,
    units.name_th
FROM sizes
CROSS JOIN colors
CROSS JOIN units
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit = EXCLUDED.unit;

COMMIT;
