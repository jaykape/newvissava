-- Add compact ASCII aliases for products whose names contain fractions.
-- Example: "L ½ x 1¼" becomes "L1/2x11/4".
-- Safe to run again; existing aliases are preserved.

BEGIN;

WITH fractional_products AS (
    SELECT
        id,
        aliases,
        regexp_replace(
            replace(
                replace(
                    replace(
                        replace(
                            replace(
                                replace(
                                    replace(
                                        replace(name_th, '½', '1/2'),
                                        '¼', '1/4'
                                    ),
                                    '¾', '3/4'
                                ),
                                '⅛', '1/8'
                            ),
                            '⅜', '3/8'
                        ),
                        '⅝', '5/8'
                    ),
                    '⅞', '7/8'
                ),
                '×', 'x'
            ),
            '\s+',
            '',
            'g'
        ) AS compact_name
    FROM products
    WHERE name_th ~ '[¼½¾⅛⅜⅝⅞]|[0-9]+/[0-9]+'
),
normalized_products AS (
    SELECT
        id,
        aliases,
        replace(compact_name, 'X', 'x') AS alias
    FROM fractional_products
)
UPDATE products AS p
SET aliases = concat_ws(' ', NULLIF(btrim(p.aliases), ''), n.alias)
FROM normalized_products AS n
WHERE p.id = n.id
  AND position(' ' || n.alias || ' ' IN ' ' || btrim(p.aliases) || ' ') = 0;

COMMIT;
