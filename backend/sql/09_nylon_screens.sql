-- มุ้งไนลอน (nylon insect screen): 6 widths x 2 colours x sold by the metre or by the roll = 24 products.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/09_nylon_screens.sql
-- Metre and roll are separate products so each keeps its own price history (prices come from bills).
-- SKU: SP-NYL-<width>IN-<WH|BK>-<M|RL>. Safe to run again: existing SKUs get the name and unit from this file.

BEGIN;

INSERT INTO products (sku, name_th, unit) VALUES
    ('SP-NYL-30IN-WH-M', 'มุ้งไนลอน 30 นิ้ว ขาว เมตร', 'เมตร'),
    ('SP-NYL-30IN-WH-RL', 'มุ้งไนลอน 30 นิ้ว ขาว ม้วน', 'ม้วน'),
    ('SP-NYL-30IN-BK-M', 'มุ้งไนลอน 30 นิ้ว ดำ เมตร', 'เมตร'),
    ('SP-NYL-30IN-BK-RL', 'มุ้งไนลอน 30 นิ้ว ดำ ม้วน', 'ม้วน'),
    ('SP-NYL-32IN-WH-M', 'มุ้งไนลอน 32 นิ้ว ขาว เมตร', 'เมตร'),
    ('SP-NYL-32IN-WH-RL', 'มุ้งไนลอน 32 นิ้ว ขาว ม้วน', 'ม้วน'),
    ('SP-NYL-32IN-BK-M', 'มุ้งไนลอน 32 นิ้ว ดำ เมตร', 'เมตร'),
    ('SP-NYL-32IN-BK-RL', 'มุ้งไนลอน 32 นิ้ว ดำ ม้วน', 'ม้วน'),
    ('SP-NYL-36IN-WH-M', 'มุ้งไนลอน 36 นิ้ว ขาว เมตร', 'เมตร'),
    ('SP-NYL-36IN-WH-RL', 'มุ้งไนลอน 36 นิ้ว ขาว ม้วน', 'ม้วน'),
    ('SP-NYL-36IN-BK-M', 'มุ้งไนลอน 36 นิ้ว ดำ เมตร', 'เมตร'),
    ('SP-NYL-36IN-BK-RL', 'มุ้งไนลอน 36 นิ้ว ดำ ม้วน', 'ม้วน'),
    ('SP-NYL-40IN-WH-M', 'มุ้งไนลอน 40 นิ้ว ขาว เมตร', 'เมตร'),
    ('SP-NYL-40IN-WH-RL', 'มุ้งไนลอน 40 นิ้ว ขาว ม้วน', 'ม้วน'),
    ('SP-NYL-40IN-BK-M', 'มุ้งไนลอน 40 นิ้ว ดำ เมตร', 'เมตร'),
    ('SP-NYL-40IN-BK-RL', 'มุ้งไนลอน 40 นิ้ว ดำ ม้วน', 'ม้วน'),
    ('SP-NYL-42IN-WH-M', 'มุ้งไนลอน 42 นิ้ว ขาว เมตร', 'เมตร'),
    ('SP-NYL-42IN-WH-RL', 'มุ้งไนลอน 42 นิ้ว ขาว ม้วน', 'ม้วน'),
    ('SP-NYL-42IN-BK-M', 'มุ้งไนลอน 42 นิ้ว ดำ เมตร', 'เมตร'),
    ('SP-NYL-42IN-BK-RL', 'มุ้งไนลอน 42 นิ้ว ดำ ม้วน', 'ม้วน'),
    ('SP-NYL-48IN-WH-M', 'มุ้งไนลอน 48 นิ้ว ขาว เมตร', 'เมตร'),
    ('SP-NYL-48IN-WH-RL', 'มุ้งไนลอน 48 นิ้ว ขาว ม้วน', 'ม้วน'),
    ('SP-NYL-48IN-BK-M', 'มุ้งไนลอน 48 นิ้ว ดำ เมตร', 'เมตร'),
    ('SP-NYL-48IN-BK-RL', 'มุ้งไนลอน 48 นิ้ว ดำ ม้วน', 'ม้วน')
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit    = EXCLUDED.unit;

COMMIT;
