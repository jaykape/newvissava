-- Keep กระจกเงา at 14x40, 16x36, 16x48, and 24x36.
-- Keep 48x72 because it has existing bill history.
-- Safe to run again.

BEGIN;

INSERT INTO products (sku, name_th, unit) VALUES
    ('GL-MIR-14X40IN', 'กระจกเงา 2 มม. 14 x 40', 'แผ่น'),
    ('GL-MIR-16X36IN', 'กระจกเงา 2 มม. 16 x 36', 'แผ่น'),
    ('GL-MIR-16X48IN', 'กระจกเงา 2 มม. 16 x 48', 'แผ่น'),
    ('GL-MIR-2MM-24X36IN', 'กระจกเงา 2 มม. 24 x 36', 'แผ่น')
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit = EXCLUDED.unit;

DELETE FROM products
WHERE sku = 'GL-MIR-3MM-01'
  AND NOT EXISTS (
      SELECT 1 FROM bill_lines WHERE bill_lines.product_id = products.id
  );

COMMIT;
