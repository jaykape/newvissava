-- Window and door hinges: (บานพับหน้าต่าง, บานพับประตู) x (สี่เหลี่ยม, ซ้าย, ขวา) x (ขาว, ชา, อบ) = 18 products.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/11_window_door_hinges.sql
-- SKU: SP-<HNGW window | HNGD door>-<SQ สี่เหลี่ยม | L ซ้าย | R ขวา>-<AN ขาว | TE ชา | WH อบ>
-- (colour codes as in 10_screen_strips.sql). Safe to run again: existing SKUs get the name and unit from this file.

BEGIN;

INSERT INTO products (sku, name_th, unit) VALUES
    ('SP-HNGW-SQ-AN', 'บานพับหน้าต่าง สี่เหลี่ยม ขาว', 'ตัว'),
    ('SP-HNGW-SQ-TE', 'บานพับหน้าต่าง สี่เหลี่ยม ชา', 'ตัว'),
    ('SP-HNGW-SQ-WH', 'บานพับหน้าต่าง สี่เหลี่ยม อบ', 'ตัว'),
    ('SP-HNGW-L-AN', 'บานพับหน้าต่าง ซ้าย ขาว', 'ตัว'),
    ('SP-HNGW-L-TE', 'บานพับหน้าต่าง ซ้าย ชา', 'ตัว'),
    ('SP-HNGW-L-WH', 'บานพับหน้าต่าง ซ้าย อบ', 'ตัว'),
    ('SP-HNGW-R-AN', 'บานพับหน้าต่าง ขวา ขาว', 'ตัว'),
    ('SP-HNGW-R-TE', 'บานพับหน้าต่าง ขวา ชา', 'ตัว'),
    ('SP-HNGW-R-WH', 'บานพับหน้าต่าง ขวา อบ', 'ตัว'),
    ('SP-HNGD-SQ-AN', 'บานพับประตู สี่เหลี่ยม ขาว', 'ตัว'),
    ('SP-HNGD-SQ-TE', 'บานพับประตู สี่เหลี่ยม ชา', 'ตัว'),
    ('SP-HNGD-SQ-WH', 'บานพับประตู สี่เหลี่ยม อบ', 'ตัว'),
    ('SP-HNGD-L-AN', 'บานพับประตู ซ้าย ขาว', 'ตัว'),
    ('SP-HNGD-L-TE', 'บานพับประตู ซ้าย ชา', 'ตัว'),
    ('SP-HNGD-L-WH', 'บานพับประตู ซ้าย อบ', 'ตัว'),
    ('SP-HNGD-R-AN', 'บานพับประตู ขวา ขาว', 'ตัว'),
    ('SP-HNGD-R-TE', 'บานพับประตู ขวา ชา', 'ตัว'),
    ('SP-HNGD-R-WH', 'บานพับประตู ขวา อบ', 'ตัว')
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit    = EXCLUDED.unit;

COMMIT;
