-- Clean-up after 04_import_products.sql: products that are not in the imported catalogue.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/05_cleanup_products.sql
-- Safe to run again: each step does nothing once it has been done.

BEGIN;

-- STL-SQ-1 "เหล็กกล่อง ⧄ 1 นิ้ว" is the same product as the catalogue's ST-SQ-8H.
-- Move its bill lines over (volume and price unchanged), then remove it.
UPDATE bill_lines
SET product_id = (SELECT id FROM products WHERE sku = 'ST-SQ-8H')
WHERE product_id = (SELECT id FROM products WHERE sku = 'STL-SQ-1')
  AND EXISTS (SELECT 1 FROM products WHERE sku = 'ST-SQ-8H');

DELETE FROM products p
WHERE p.sku = 'STL-SQ-1'
  AND NOT EXISTS (SELECT 1 FROM bill_lines l WHERE l.product_id = p.id);

-- DUMMY1 "เตี๋ยว" was a test entry; remove it unless a bill uses it.
DELETE FROM products p
WHERE p.sku = 'DUMMY1'
  AND NOT EXISTS (SELECT 1 FROM bill_lines l WHERE l.product_id = p.id);

COMMIT;
