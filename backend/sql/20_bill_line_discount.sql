-- Adds a discount (ส่วนลด, percent) to every bill line, and the line amount the whole app sums.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/20_bill_line_discount.sql
-- Existing lines get 0%. Safe to rerun. A fresh setup does not need it (01_schema.sql has both columns).
--
-- amount = volume x unit_price less the discount, rounded to satang per line. Balances, bill totals and
-- sales totals all sum it, so they match the PDF (app/bill_pdf.py rounds each line the same way).

BEGIN;

ALTER TABLE bill_lines
    ADD COLUMN IF NOT EXISTS discount NUMERIC(5,2) NOT NULL DEFAULT 0
        CHECK (discount >= 0 AND discount <= 100);

ALTER TABLE bill_lines
    ADD COLUMN IF NOT EXISTS amount NUMERIC(12,2)
        GENERATED ALWAYS AS (round(volume * unit_price * (100 - discount) / 100, 2)) STORED;

COMMIT;
