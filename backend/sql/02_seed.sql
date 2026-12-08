-- Sample data, the same as the frontend's dummyData.ts. Run after 01_schema.sql:
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/02_seed.sql

BEGIN;

INSERT INTO customers (name, aliases) VALUES
    ('คุณสมชาย ใจดี', ARRAY['สมชาย', 'ชาย']),
    ('ร้านพรชัย',     ARRAY['พรชัย']),
    ('บจก. ไทยเหล็ก', ARRAY['ไทยเหล็ก']);

-- The three products the sample bills use, as in the catalogue (04_import_products.sql loads the rest).
INSERT INTO products (sku, name_th, unit) VALUES
    ('AL-L-4H-WH', 'L 4 หุน อบขาว',       'เส้น'),
    ('ST-SQ-8H',   'เหล็กกล่อง ⧄ 1 นิ้ว', 'เส้น'),
    ('AL-L-4H-MF', 'L 4 หุน ไม่ชุบ',      'เส้น')
ON CONFLICT (sku) DO NOTHING;

-- Bills. Prices have no table: the price list is read from these lines.
-- Each seed bill is one (customer, date) pair, which is how the lines find their bill below.
CREATE TEMP TABLE seed_lines (
    customer TEXT, date DATE, position INT, sku TEXT, volume NUMERIC, unit_price NUMERIC(12,2)
) ON COMMIT DROP;

INSERT INTO seed_lines VALUES
    ('คุณสมชาย ใจดี', '2026-10-25', 0, 'AL-L-4H-WH',  8, 82.00),
    ('ร้านพรชัย',     '2026-11-10', 0, 'AL-L-4H-WH', 15, 80.00),
    ('ร้านพรชัย',     '2026-11-10', 1, 'AL-L-4H-MF',  5, 68.00),
    ('บจก. ไทยเหล็ก', '2026-11-15', 0, 'ST-SQ-8H',   30, 29.00),
    ('คุณสมชาย ใจดี', '2026-11-28', 0, 'AL-L-4H-WH', 10, 85.00),
    ('คุณสมชาย ใจดี', '2026-11-28', 1, 'ST-SQ-8H',   20, 30.00);

INSERT INTO bills (customer_id, date)
SELECT DISTINCT c.id, s.date
FROM seed_lines s JOIN customers c ON c.name = s.customer
ORDER BY s.date, c.id;

INSERT INTO bill_lines (bill_id, position, product_id, volume, unit_price)
SELECT b.id, s.position, p.id, s.volume, s.unit_price
FROM seed_lines s
JOIN customers c ON c.name = s.customer
JOIN bills b     ON b.customer_id = c.id AND b.date = s.date
JOIN products p  ON p.sku = s.sku;

INSERT INTO payments (customer_id, type, date, amount, note)
SELECT id, 'transfer', DATE '2026-11-30', 1000.00, '' FROM customers WHERE name = 'คุณสมชาย ใจดี';

COMMIT;
