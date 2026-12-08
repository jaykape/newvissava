-- Shop customers (19), as given by the shop.
--   psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/07_import_customers.sql
-- Safe to run again: a name that already exists is skipped. Aliases can be added later in the app.

BEGIN;

INSERT INTO customers (name) VALUES
    ('แสงทอง'),
    ('โอตี๋'),
    ('น้องกุ้ง'),
    ('ฮงเจริญชัย'),
    ('สตาร์อลูมินั่ม'),
    ('บัวนิมิตร'),
    ('วราพร'),
    ('ช่างแป๊ะ'),
    ('ช่างสมยศ'),
    ('ส.อลูมิเนียม'),
    ('พนัสAL'),
    ('SKK'),
    ('โชควัฒนา'),
    ('ซ้อเพียว'),
    ('เฮียเฮง'),
    ('ช่างชัย'),
    ('ช่างต๊ะ'),
    ('ช่างต้อย'),
    ('เจริญแสง')
ON CONFLICT (name) DO NOTHING;

COMMIT;
