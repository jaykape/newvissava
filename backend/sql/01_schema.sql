-- Tables for the shop tracker. Run against "test-vissava":
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/01_schema.sql
-- WARNING: drops and recreates every table, so all data is lost.
-- Money is NUMERIC(12,2); volumes are NUMERIC so "10" stays "10" and "2.5" stays "2.5".

BEGIN;

DROP TABLE IF EXISTS chat_messages, chats, payments, bill_lines, bills, prices, products, customers CASCADE;  -- prices: old table, now derived from bills
DROP TYPE IF EXISTS payment_type, chat_role;

CREATE TYPE payment_type AS ENUM ('cash', 'transfer', 'cheque');
CREATE TYPE chat_role AS ENUM ('user', 'assistant');

CREATE TABLE customers (
    id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name    TEXT NOT NULL UNIQUE CHECK (btrim(name) <> ''),
    aliases TEXT[] NOT NULL DEFAULT '{}'   -- other names, used for search
);

CREATE TABLE products (
    id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku     TEXT NOT NULL UNIQUE CHECK (btrim(sku) <> ''),
    name_th TEXT NOT NULL CHECK (btrim(name_th) <> ''),
    unit    TEXT NOT NULL DEFAULT '',
    aliases TEXT NOT NULL DEFAULT ''       -- other names in one string, used for search
);

CREATE TABLE bills (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    date        DATE NOT NULL,
    note        TEXT NOT NULL DEFAULT ''   -- free-text comment, not printed on the PDF
);
-- A customer's bills, newest first: "latest price per product" and the payments/balance lookups.
CREATE INDEX bills_customer_date_idx ON bills (customer_id, date DESC, id DESC);

-- Prices have no table of their own: a customer's price for a product is the unit_price
-- on their most recent bill line for it (see app/routers/prices.py).
CREATE TABLE bill_lines (
    bill_id    INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,           -- keeps the order the lines were entered in
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    volume     NUMERIC NOT NULL CHECK (volume > 0),
    unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    discount   NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (discount >= 0 AND discount <= 100),  -- percent
    -- What the line costs: rounded per line, as on the PDF. Every total and balance sums this.
    amount     NUMERIC(12,2) GENERATED ALWAYS AS (round(volume * unit_price * (100 - discount) / 100, 2)) STORED,
    PRIMARY KEY (bill_id, position)
);
-- Every line of one product, with the price read straight from the index:
-- a customer's price history for a product, and the "is this product used in a bill" check.
CREATE INDEX bill_lines_product_bill_idx ON bill_lines (product_id, bill_id) INCLUDE (unit_price);

CREATE TABLE payments (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    type        payment_type NOT NULL,
    date        DATE NOT NULL,
    amount      NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    note        TEXT NOT NULL DEFAULT ''
);
CREATE INDEX payments_customer_idx ON payments (customer_id);

CREATE TABLE chats (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title      TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE chat_messages (
    id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    role    chat_role NOT NULL,
    text    TEXT NOT NULL
);
CREATE INDEX chat_messages_chat_idx ON chat_messages (chat_id, id);

COMMIT;
