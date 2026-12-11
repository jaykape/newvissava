-- Suppliers (ซัพพลายเออร์), incoming batches (นำเข้า), payments to suppliers, and product stock counts.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/22_suppliers_stock.sql
-- Safe to rerun. A fresh setup does not need it (01_schema.sql has all of it).
--
-- The supplier side mirrors the customer side table for table:
--   customers -> suppliers, bills -> purchases, bill_lines -> purchase_lines, payments -> supplier_payments.
-- Stock: products.stock_count is what was counted at the end of products.stock_date. The remaining stock is
-- that count + purchase lines dated after it - bill lines dated after it (app/routers/products.py).
-- A product never counted has no remaining figure. A recount overwrites the old count.

BEGIN;

CREATE TABLE IF NOT EXISTS suppliers (
    id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name    TEXT NOT NULL UNIQUE CHECK (btrim(name) <> ''),
    aliases TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS purchases (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
    date        DATE NOT NULL,
    note        TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS purchases_supplier_date_idx ON purchases (supplier_id, date DESC, id DESC);

CREATE TABLE IF NOT EXISTS purchase_lines (
    purchase_id INTEGER NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL,
    product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    volume      NUMERIC NOT NULL CHECK (volume > 0),
    unit_price  NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    discount    NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (discount >= 0 AND discount <= 100),
    amount      NUMERIC(12,2) GENERATED ALWAYS AS (round(volume * unit_price * (100 - discount) / 100, 2)) STORED,
    PRIMARY KEY (purchase_id, position)
);
CREATE INDEX IF NOT EXISTS purchase_lines_product_purchase_idx
    ON purchase_lines (product_id, purchase_id) INCLUDE (unit_price);

CREATE TABLE IF NOT EXISTS supplier_payments (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
    type        payment_type NOT NULL,
    date        DATE NOT NULL,
    amount      NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    note        TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS supplier_payments_supplier_idx ON supplier_payments (supplier_id);

ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_count NUMERIC CHECK (stock_count >= 0);
ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_date DATE;
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_stock_both;
ALTER TABLE products ADD CONSTRAINT products_stock_both CHECK ((stock_count IS NULL) = (stock_date IS NULL));

COMMIT;
