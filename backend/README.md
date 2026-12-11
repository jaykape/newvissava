# Backend (FastAPI + PostgreSQL)

Serves everything the frontend's `src/api/dummyData.ts` pretended to, under `/api`.
The Vite dev server forwards `/api` to `http://localhost:8000`.

## Database

Local PostgreSQL 19 on port **5433**, database `test-vissava`. Run the SQL files in order:

```sh
psql -U postgres -h localhost -p 5433 -f sql/00_create_database.sql              # once
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/01_schema.sql      # drops and recreates all tables
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/02_seed.sql        # sample customers, bills, payments
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/04_import_products.sql  # product catalogue (393 items)
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/06_rubber_03_packs.sql   # ยาง 03 sacks (1 กระสอบ = 30 ม้วน)
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/07_import_customers.sql  # the shop's customers (19)
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/09_nylon_screens.sql     # มุ้งไนลอน 30–48 นิ้ว x ขาว/ดำ x เมตร/ม้วน (24)
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/10_screen_strips.sql     # เส้นประตู/หน้าต่าง x มีริม/ไม่มีริม x ขาว/อบ/ชา (12)
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/11_window_door_hinges.sql # บานพับหน้าต่าง/ประตู x สี่เหลี่ยม/ซ้าย/ขวา x ขาว/ชา/อบ (18)
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/12_flat_bolts.sql       # กลอนแบน ตัว/ถุง/ลัง (3)
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/13_sliding_wheels.sql   # ล้อบานเลื่อน (3) and ล้อมุ้งบานเลื่อน (2)
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/16_rubber_color_unit_variants.sql # ยางสีดำ/เทา/ชา x ม้วน/เมตร
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/17_rubber_feet_inside.sql # ขายางสวมในและแบบปีก
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/18_screw_unit_variants.sql # น็อต กล่อง/ตัว/ลัง
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/19_mirror_sizes.sql # กระจกเงา ตามขนาดที่กำหนด
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/21_plug_unit_variants.sql # ตุ๊กตา มุม/ตัน/ทะลุ x ตัว/ถุง/กระสอบ, ฐานตุ๊กตา x ตัว/กระสอบ (13)
psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/24_rubber_feet_sack.sql # ขายาง x ตัว/กระสอบ (22)
```

Pack sizes are separate products (e.g. `SP-RUB-03-BK-SK30`, unit กระสอบ) so each keeps its own price.
Rubber size codes, including `05P`, have separate products for each color and unit; the existing 03 sack products remain separate.

`04_import_products.sql` is generated from `products_sku_name_unit.csv` and can be run again at
any time: existing SKUs get the file's name and unit, other products are left alone.
To add compact ASCII search aliases for product names containing fractions, run
`psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/15_product_fraction_aliases.sql`.
For example, `L ½ x 1¼` gets the alias `L1/2x11/4`. This script is safe to rerun.

Migrations for a database made with older files (a fresh setup does not need them):
- `03_prices_from_bills.sql`: drops the old `prices` table and adds the composite indexes.
- `08_product_aliases_bill_note.sql`: adds `products.aliases` (other names, one string, used for search)
  and `bills.note` (a comment on the bill, shown in the app only, not on the PDF).
- `14_dimension_spacing.sql`: writes dimensions in product names as "a x b" ("½x1¼" -> "½ x 1¼"). The app does
  the same to every name it saves (`dimension_spacing` in `app/routers/products.py`).
- `22_suppliers_stock.sql`: adds the supplier side (`suppliers`, `purchases`, `purchase_lines`,
  `supplier_payments`) and the stock count on products (`stock_count`, `stock_date`).
- `23_bill_old_id.sql` (after 22): adds `old_id` to `bills` and `purchases`, the number on an old paper bill
  (digits and `/` only, e.g. `091/2453`), optional and unique per table.
- `25_product_printed_name.sql`: adds `products.printed_name` (ชื่อในบิล), printed on PDFs instead of the name when set.
- `20_bill_line_discount.sql`: adds `bill_lines.discount` (ส่วนลด, percent, 0 for existing lines) and
  `bill_lines.amount`, the line total after the discount, rounded per line. Every total and balance sums `amount`.
- `05_cleanup_products.sql`: moves bill lines from `STL-SQ-1` to the catalogue's `ST-SQ-8H`
  and removes `STL-SQ-1` and the test product `DUMMY1`.

Prices are not stored. A customer's price for a product is the `unit_price` on their latest
bill line for it (`app/routers/prices.py`), so the price list changes only by saving bills.
A supplier's cost price works the same way, from their incoming batches (นำเข้า).
Each line also has a `discount` percent, taken off `volume x unit_price`; `unit_price` is before it.
The PDF has a ส่วนลด column, left blank on lines with no discount.

To use another database, set `DATABASE_URL`, for example
`postgresql://postgres:admin@127.0.0.1:5433/test-vissava`.

## Run

```sh
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

## Layout

- `app/main.py`: the app, the `/api` prefix, and one-line validation errors
- `app/db.py`: connection pool; one transaction per request
- `app/schemas.py`: request and response shapes, the same as `src/types.ts`
- `app/errors.py`: Thai error messages and money and number checks
- `app/sides.py`: the customer side and the supplier side. Suppliers mirror customers table for table
  (suppliers, purchases = นำเข้า, purchase_lines, supplier_payments), so `parties`, `bills`, `payments` and
  `prices` in `app/routers/` each build one router per side: `/customers` + `/bills` + `/payments`, and
  `/suppliers` + `/purchases` + `/supplier-payments`. In the API both sides use the same shapes: a customer
  or supplier is a party (`party_id`), and a bill or incoming batch is a bill. Only customer bills have a PDF.
- `app/routers/`: parties (customers and suppliers, with balance), products (with stock), prices (read-only,
  from bills), bills, payments, chats

## Stock

A product's stock count (`products.stock_count`) is what was on hand at the end of `stock_date`. Remaining stock is
that count, plus incoming batch lines dated after it, minus bill lines dated after it (`app/routers/products.py`).
A product never counted shows no remaining figure. A recount overwrites the old count; no history is kept.
Each pack size is its own product, with its own stock.
- `app/bill_pdf.py`: `GET /api/bills/{id}/pdf`, the bill as a delivery note (ใบส่งสินค้าชั่วคราว) with
  signature boxes for ผู้รับของ, ผู้ส่งของ and ผู้เช็คของ. Built with ReportLab; Thai shaping needs `uharfbuzz`.
  Fonts are bundled in `app/fonts` (SIL Open Font License): Sarabun for text, Noto Sans Math for ⧄ and Φ.
  Fractions in product names (½, ¼, 1¼, 3/32, 1 1/4) are drawn stacked (`FractionText`), the same rules as
  `src/components/ProductName.tsx` in the app. Names stay plain text in the database.

Errors come back as `{"detail": "<Thai message>"}`, which the frontend shows as is:
400 for invalid input, 404 for a missing record, 409 for duplicates and refused deletes.

## Chat assistant

The chat page talks to a LangChain agent on an OpenAI model (`app/chat_agent.py`). Put the key in
`backend/.env` (loaded by `app/__init__.py`, never committed):

```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-5.4-mini   # optional, this is the default
```

What it is told before every chat is in `app/prompt.py`: `SYSTEM_PROMPT` (how it behaves) and `SHOP_NOTES`
(your own notes for every chat, empty by default). Edit them as plain text; the backend reloads by itself.

The model can only call the read-only tools in `app/chat_tools.py`: find customers and products, balances,
who owes, bills and bill lines, a customer's prices and price history, payments, and sales totals by
product, customer or month. Each tool runs one fixed SQL query (the model never writes SQL) inside a
`READ ONLY` transaction. The last 20 messages of a chat go along as history. If the model call fails, the
user sees a Thai error (502) and nothing is saved; the details go to the server log.
Questions and the data the tools return are sent to OpenAI.
