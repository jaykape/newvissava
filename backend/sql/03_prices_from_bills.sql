-- Migration for a database made with the old 01_schema.sql: prices now come from past bills.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/03_prices_from_bills.sql
-- Drops the prices table (its rows are lost) and keeps all bills, payments and the rest.
-- A fresh setup does not need this file: 01_schema.sql already has the new layout.

BEGIN;

DROP TABLE IF EXISTS prices;

-- Replaced by the composite indexes below.
DROP INDEX IF EXISTS bills_customer_idx;
DROP INDEX IF EXISTS bill_lines_product_idx;

-- A customer's bills, newest first: "latest price per product" and the payments/balance lookups.
CREATE INDEX IF NOT EXISTS bills_customer_date_idx ON bills (customer_id, date DESC, id DESC);

-- Every line of one product, with the price read straight from the index:
-- a customer's price history for a product, and the "is this product used in a bill" check.
CREATE INDEX IF NOT EXISTS bill_lines_product_bill_idx ON bill_lines (product_id, bill_id) INCLUDE (unit_price);

COMMIT;
