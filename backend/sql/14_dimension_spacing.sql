-- Product names: write dimensions with spaces around the x, "½x1¼" -> "½ x 1¼", "30x60" -> "30 x 60",
-- and "ครึ่ง x3" -> "ครึ่ง x 3". × and X become x too. Same rule as dimension_spacing() in app/routers/products.py,
-- which applies it to every name saved from the app.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/14_dimension_spacing.sql
-- Safe to run again.

BEGIN;

UPDATE products
SET name_th = regexp_replace(
        regexp_replace(name_th, '([0-9¼½¾⅛⅜⅝⅞]) *[xX×] *(?=[0-9¼½¾⅛⅜⅝⅞])', '\1 x ', 'g'),
        '(\s)[xX×](?=[0-9¼½¾⅛⅜⅝⅞])', '\1x ', 'g')
WHERE name_th ~ '[0-9¼½¾⅛⅜⅝⅞] *[xX×] *[0-9¼½¾⅛⅜⅝⅞]|\s[xX×][0-9¼½¾⅛⅜⅝⅞]';

COMMIT;
