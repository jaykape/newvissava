-- ตุ๊กตา มุม, ตัน and ทะลุ sold by the piece, the bag and the sack: 3 products each.
-- ฐานตุ๊กตา (เทา, อบขาว) sold by the piece and the sack only: 2 products each.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/21_plug_unit_variants.sql
-- Each pack is its own product so it keeps its own price history (as with 12_flat_bolts.sql).
-- The existing SKUs (SP-PLG-COR, -SOL, -THR, SP-PLGB-GR, -WH) stay as the ตัว version;
-- -BAG is ถุง, -SK is กระสอบ.
-- Safe to run again: existing SKUs get the name and unit from this file.

BEGIN;

INSERT INTO products (sku, name_th, unit) VALUES
    ('SP-PLG-COR',     'ตุ๊กตา มุม ตัว',     'ตัว'),
    ('SP-PLG-COR-BAG', 'ตุ๊กตา มุม ถุง',     'ถุง'),
    ('SP-PLG-COR-SK',  'ตุ๊กตา มุม กระสอบ',  'กระสอบ'),
    ('SP-PLG-SOL',     'ตุ๊กตา ตัน ตัว',     'ตัว'),
    ('SP-PLG-SOL-BAG', 'ตุ๊กตา ตัน ถุง',     'ถุง'),
    ('SP-PLG-SOL-SK',  'ตุ๊กตา ตัน กระสอบ',  'กระสอบ'),
    ('SP-PLG-THR',     'ตุ๊กตา ทะลุ ตัว',    'ตัว'),
    ('SP-PLG-THR-BAG', 'ตุ๊กตา ทะลุ ถุง',    'ถุง'),
    ('SP-PLG-THR-SK',  'ตุ๊กตา ทะลุ กระสอบ', 'กระสอบ'),
    ('SP-PLGB-GR',     'ฐานตุ๊กตา เทา ตัว',     'ตัว'),
    ('SP-PLGB-GR-SK',  'ฐานตุ๊กตา เทา กระสอบ',  'กระสอบ'),
    ('SP-PLGB-WH',     'ฐานตุ๊กตา อบขาว ตัว',    'ตัว'),
    ('SP-PLGB-WH-SK',  'ฐานตุ๊กตา อบขาว กระสอบ', 'กระสอบ')
ON CONFLICT (sku) DO UPDATE
    SET name_th = EXCLUDED.name_th,
        unit    = EXCLUDED.unit;

COMMIT;
