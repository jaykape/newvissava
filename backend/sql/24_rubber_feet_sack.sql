-- ขายาง (rubber feet) sold by the piece and the sack: 2 products each.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/24_rubber_feet_sack.sql
-- Each pack is its own product so it keeps its own price history and stock (as with 21_plug_unit_variants.sql).
-- The existing SKUs stay as the ตัว version, renamed with ตัว at the end, so their bill history stays attached;
-- -SK is กระสอบ.
-- Safe to run again: existing SKUs get the name and unit from this file.

SET client_encoding = 'UTF8';

BEGIN;

INSERT INTO products (sku, name_th, unit) VALUES
    ('SP-FISH',        'ขายางป.ปลา ตัว',              'ตัว'),
    ('SP-FISH-SK',     'ขายางป.ปลา กระสอบ',           'กระสอบ'),
    ('SP-FT-10H',      'ขายาง 1¼ นิ้ว ตัว',            'ตัว'),
    ('SP-FT-10H-SK',   'ขายาง 1¼ นิ้ว กระสอบ',         'กระสอบ'),
    ('SP-FTIN-5H',     'ขายาง 5 หุน สวมใน ตัว',        'ตัว'),
    ('SP-FTIN-5H-SK',  'ขายาง 5 หุน สวมใน กระสอบ',     'กระสอบ'),
    ('SP-FTIN-6H',     'ขายาง 6 หุน สวมใน ตัว',        'ตัว'),
    ('SP-FTIN-6H-SK',  'ขายาง 6 หุน สวมใน กระสอบ',     'กระสอบ'),
    ('SP-FTIN-8H',     'ขายาง 1 นิ้ว สวมใน ตัว',       'ตัว'),
    ('SP-FTIN-8H-SK',  'ขายาง 1 นิ้ว สวมใน กระสอบ',    'กระสอบ'),
    ('SP-FTIN-10H',    'ขายาง 1¼ นิ้ว สวมใน ตัว',      'ตัว'),
    ('SP-FTIN-10H-SK', 'ขายาง 1¼ นิ้ว สวมใน กระสอบ',   'กระสอบ'),
    ('SP-FTIN-12H',    'ขายาง 1½ นิ้ว สวมใน ตัว',      'ตัว'),
    ('SP-FTIN-12H-SK', 'ขายาง 1½ นิ้ว สวมใน กระสอบ',   'กระสอบ'),
    ('SP-FTSK',        'ขายางฉากซิงค์ ตัว',            'ตัว'),
    ('SP-FTSK-SK',     'ขายางฉากซิงค์ กระสอบ',         'กระสอบ'),
    ('SP-FTSQ-5H',     'ขายาง 5 หุน ตัว',              'ตัว'),
    ('SP-FTSQ-5H-SK',  'ขายาง 5 หุน กระสอบ',           'กระสอบ'),
    ('SP-FTW-6H',      'ขายาง 6 หุน ปีก ตัว',          'ตัว'),
    ('SP-FTW-6H-SK',   'ขายาง 6 หุน ปีก กระสอบ',       'กระสอบ'),
    ('SP-FTW-8H',      'ขายาง 1 นิ้ว ปีก ตัว',         'ตัว'),
    ('SP-FTW-8H-SK',   'ขายาง 1 นิ้ว ปีก กระสอบ',      'กระสอบ')
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit    = EXCLUDED.unit;

COMMIT;
