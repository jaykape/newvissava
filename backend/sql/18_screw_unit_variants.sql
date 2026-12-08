-- Existing น็อต SKUs represent กล่อง; preserve those SKUs and bill history.
-- Add ตัว and ลัง variants as separate products with independent price histories.
-- Safe to run again.

BEGIN;

UPDATE products
SET name_th = name_th || ' กล่อง'
WHERE sku LIKE 'SP-SCR-%'
  AND unit = 'กล่อง'
  AND name_th !~ ' กล่อง$';

WITH box_products AS (
    SELECT sku, name_th
    FROM products
    WHERE sku LIKE 'SP-SCR-%'
      AND unit = 'กล่อง'
      AND name_th ~ ' กล่อง$'
),
variants AS (
    SELECT
        sku || '-EA' AS sku,
        regexp_replace(name_th, ' กล่อง$', ' ตัว') AS name_th,
        'ตัว' AS unit
    FROM box_products
    UNION ALL
    SELECT
        sku || '-BOX' AS sku,
        regexp_replace(name_th, ' กล่อง$', ' ลัง') AS name_th,
        'ลัง' AS unit
    FROM box_products
)
INSERT INTO products (sku, name_th, unit)
SELECT sku, name_th, unit
FROM variants
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit = EXCLUDED.unit;

COMMIT;
