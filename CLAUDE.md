# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A B2B tracker for a Thai hardware/aluminium shop: customers, products, bills, payments, per-customer prices, balances, printable bill PDFs, and a read-only chat assistant. UI text, error messages and data are Thai.

- Frontend: React 19 + TypeScript + Vite at the repo root (`src/`). No router, no state library.
- Backend: FastAPI + psycopg 3 (raw SQL, no ORM) + PostgreSQL in `backend/`. See `backend/README.md` for full DB setup and details.

## Commands

Windows machine; the backend venv lives at `backend/.venv`.

```sh
start.bat                      # starts backend (8000) and frontend (5173) in two windows, opens the browser
npm run dev                    # frontend only; Vite proxies /api -> http://localhost:8000
npm run build                  # tsc -b && vite build (tsc is the only type check / lint)

cd backend
.venv/Scripts/python -m pip install -r requirements.txt
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8000   # API docs at /docs
```

There are no tests and no linter configured.

Database: local PostgreSQL on port **5433** (not 5432), database `test-vissava`, default URL `postgresql://postgres:admin@127.0.0.1:5433/test-vissava` (override with `DATABASE_URL`). Schema and data are plain SQL files in `backend/sql/`, run in numeric order with `psql -U postgres -h localhost -p 5433 -d test-vissava -f sql/NN_*.sql`. `01_schema.sql` drops and recreates every table. Some files are migrations for older databases only — `backend/README.md` lists which to run for a fresh setup. New data changes go in a new numbered SQL file.

`backend/.env` (gitignored, loaded by `app/__init__.py`) holds `OPENAI_API_KEY`, optional `OPENAI_MODEL` and `DATABASE_URL`.

## Architecture

### API contract
- Every route is under `/api`. `backend/app/schemas.py` (Pydantic) mirrors `src/types.ts`; change both together.
- **Two sides, one implementation.** Suppliers mirror customers table for table: `suppliers`/`customers`, `purchases` (นำเข้า)/`bills`, `purchase_lines`/`bill_lines`, `supplier_payments`/`payments`. `backend/app/sides.py` and `src/sides.ts` describe each side (table/URL names, Thai words); the `parties`, `bills`, `payments` and `prices` routers and the matching frontend pages (`Parties`, `bills/`, `Payments`, `Prices`) are written once and built per side. So the API uses neutral names: `party_id` (customer or supplier) and "bill" (bill or incoming batch); the DB keeps `customer_id`/`supplier_id`. A change to one side's behaviour is a change to both unless it's gated by a `Side` field (e.g. `pdf`). Side fields are interpolated into SQL as identifiers: only ever from the fixed `Side` constants.
- Both sides' pages are mounted at once, so DOM ids are prefixed per side (e.g. `bills-…` / `purchases-…`).
- Money, prices and volumes travel as **decimal strings** (`"1250.00"`), never floats. SQL casts them with `::text`; the backend parses with `errors.money()` / `errors.positive_number()`. DB uses `NUMERIC(12,2)` for money, plain `NUMERIC` for volumes.
- Dates are `"YYYY-MM-DD"` (Western year) in the API/DB; the UI shows and accepts day/month/**Buddhist year** (`dateLabel` / `parseThaiDate` in `src/utils.ts`, `ThaiDateInput`).
- Errors are always `{"detail": "<Thai message>"}` and the frontend displays `detail` verbatim: 400 invalid input, 404 missing, 409 duplicate/refused delete. Use the helpers in `backend/app/errors.py`. `main.py` flattens FastAPI's 422 validation list into one string for the same reason.

### Backend
- `db.get_conn` is a FastAPI dependency giving one pooled connection inside one transaction per request (commit on success, rollback on any exception), with `dict_row` rows.
- Routers in `app/routers/` each hold their own SQL strings. Bill updates replace all lines (delete + reinsert); `bill_lines.position` keeps entry order.
- **Prices are not stored.** A customer's price for a product is the `unit_price` on their latest bill line for it (`routers/prices.py`, read-only). The same holds for a supplier's cost price, from their purchases. Balance = billed − paid (`balance_sql(side)` in `routers/parties.py`; `BALANCE_SQL` is the customer one, reused by the chat tools).
- Each bill line has a `discount` percent. `bill_lines.amount` is a generated column (`round(volume * unit_price * (100 - discount) / 100, 2)`); every SQL total sums `amount`, never recomputes it. `lineTotal` in `src/utils.ts` and `bill_pdf.py` (ROUND_HALF_UP) repeat the same per-line rounding — keep all three in step.
- Product names are normalized on save so dimensions read `a x b` (`dimension_spacing` in `routers/products.py`); frontend search folds queries the same way (`fold` in `src/utils.ts`). Keep these two in sync.
- `bill_pdf.py` renders a delivery note (ใบส่งสินค้าชั่วคราว) with ReportLab + `uharfbuzz` for Thai shaping, using bundled fonts in `app/fonts/`. Fractions in names are drawn stacked with the same rules as `src/components/ProductName.tsx`; names stay plain text in the DB.
- Chat assistant: `chat_agent.py` builds a LangChain agent on OpenAI per request; instructions come from `prompt.py` (`SYSTEM_PROMPT`, `SHOP_NOTES`). The model may only call tools in `chat_tools.py`, each a fixed parameterized query run in a `READ ONLY` transaction — the model never writes SQL and must not be given write tools. Last 20 messages are sent as history; failures surface as a Thai 502 and nothing is saved.
- SKU suggestion: `POST /products/suggest-sku` (`sku_agent.py`) sends the new name plus every existing `sku<TAB>name` to the model in one plain call (no tools), takes the first line as the SKU, and appends `-2`, `-3`… if it collides (case-insensitive). Same 502 on failure.

### Frontend
- `src/App.tsx` renders all pages at once and hides inactive ones, so unsaved input survives tab switches. Each page gets `isActive`; `useApi(path, isActive)` (re)loads when the tab becomes active or the path changes.
- All HTTP goes through `api<T>(path, method, body)` in `src/api/index.ts`. `USE_DUMMY = true` switches to the in-memory mock in `src/api/dummyData.ts` (keyed like `"GET /customers/:id/prices"`) — keep it consistent if you add endpoints and want the mock to work.
- Search (`searchTokens`, `matchesAll`, `searchRank` in `src/utils.ts`): every space-separated token must appear, any order; results are ranked by whole-word/number matches. Products search over name, SKU and `aliases`; customers over name and `aliases`.
- `tsconfig.json` is strict with `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` (use `import type` for types) and `erasableSyntaxOnly` (no enums/namespaces/parameter properties).
- Stock: `products.stock_count`/`stock_date` is the last count (on hand at the end of that day; overwritten on recount, no history). Remaining = count + purchase lines dated **after** it − bill lines dated after it, computed in `SELECT_PRODUCTS` (`routers/products.py`); null when never counted, may go negative. Every pack-size product has its own stock.
- Bill lines in `src/pages/bills/BillEditor.tsx` are reordered by drag handle with `@dnd-kit` (sortable); each line gets a client-only `id` while editing, stripped before saving. The saved order is the array order (`bill_lines.position`).
- Styling is plain CSS (`src/index.css` plus a few component CSS files); light/dark theme via `data-theme` on `<html>`, set early in `index.html` and managed by `src/hooks/useTheme.ts`.
