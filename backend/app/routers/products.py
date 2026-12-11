import re

from fastapi import APIRouter, Depends, HTTPException, Response
from psycopg import Connection

from ..db import get_conn, pool
from ..errors import bad_request, conflict, nonnegative_number, not_found
from ..schemas import Product, ProductIn, SkuSuggestion, SkuSuggestionIn
from ..sku_agent import SkuUnavailable, suggest, unique

router = APIRouter(prefix="/products", tags=["products"])

# Dimensions get spaces around the x: "½x1¼" -> "½ x 1¼", "ครึ่ง x3" -> "ครึ่ง x 3" (as in sql/14_dimension_spacing.sql).
_DIGIT = "0-9¼½¾⅛⅜⅝⅞"
_DIM_BETWEEN = re.compile(rf"([{_DIGIT}]) *[xX×] *(?=[{_DIGIT}])")
_DIM_AFTER_SPACE = re.compile(rf"(\s)[xX×](?=[{_DIGIT}])")


def dimension_spacing(name: str) -> str:
    return _DIM_AFTER_SPACE.sub(r"\1x ", _DIM_BETWEEN.sub(r"\1 x ", name))


# Remaining stock: the last count, plus what came in (นำเข้า) after its date, minus what was billed after it.
# The count is what was on hand at the end of stock_date, so lines on that day are already in it.
# NULL for a product never counted.
SELECT_PRODUCTS = """
    SELECT p.id, p.sku, p.name_th, p.unit, p.aliases, p.printed_name,
           trim_scale(p.stock_count)::text AS stock_count, p.stock_date::text AS stock_date,
           trim_scale(p.stock_count
               + coalesce((SELECT sum(l.volume) FROM purchase_lines l JOIN purchases b ON b.id = l.purchase_id
                            WHERE l.product_id = p.id AND b.date > p.stock_date), 0)
               - coalesce((SELECT sum(l.volume) FROM bill_lines l JOIN bills b ON b.id = l.bill_id
                            WHERE l.product_id = p.id AND b.date > p.stock_date), 0))::text AS remaining
    FROM products p
"""


def clean(conn: Connection, body: ProductIn, own_id: int | None = None) -> dict:
    sku, name_th, unit = body.sku.strip(), dimension_spacing(body.name_th.strip()), body.unit.strip()
    aliases = " ".join(body.aliases.split())  # one line, single spaces
    printed_name = dimension_spacing(" ".join(body.printed_name.split()))  # optional; "" prints name_th
    if not sku or not name_th:
        raise bad_request("ต้องใส่รหัสและชื่อสินค้า")
    taken = conn.execute(
        "SELECT 1 FROM products WHERE sku = %s AND id IS DISTINCT FROM %s", (sku, own_id)
    ).fetchone()
    if taken:
        raise conflict(f"รหัส {sku} มีอยู่แล้ว")
    # A stock count needs both the number and its date; both empty means "not counted".
    count_text = body.stock_count.strip()
    if bool(count_text) != (body.stock_date is not None):
        raise bad_request("ใส่จำนวนสต็อกที่นับได้พร้อมวันที่นับ (หรือเว้นว่างทั้งคู่)")
    stock_count = nonnegative_number(count_text, "จำนวนสต็อกไม่ถูกต้อง") if count_text else None
    return {"sku": sku, "name_th": name_th, "unit": unit, "aliases": aliases, "printed_name": printed_name,
            "stock_count": stock_count, "stock_date": body.stock_date}


def fetch_product(conn: Connection, product_id: int) -> dict:
    return conn.execute(SELECT_PRODUCTS + " WHERE p.id = %s", (product_id,)).fetchone()


@router.get("", response_model=list[Product])
def list_products(conn: Connection = Depends(get_conn)):
    return conn.execute(SELECT_PRODUCTS + " ORDER BY p.sku").fetchall()


@router.post("", response_model=Product, status_code=201)
def create_product(body: ProductIn, conn: Connection = Depends(get_conn)):
    product_id = conn.execute(
        """INSERT INTO products (sku, name_th, unit, aliases, printed_name, stock_count, stock_date)
           VALUES (%(sku)s, %(name_th)s, %(unit)s, %(aliases)s, %(printed_name)s, %(stock_count)s, %(stock_date)s) RETURNING id""",
        clean(conn, body),
    ).fetchone()["id"]
    return fetch_product(conn, product_id)


@router.post("/suggest-sku", response_model=SkuSuggestion)
def suggest_sku(body: SkuSuggestionIn):
    """One AI-guessed SKU for a new product, in the style of the existing ones and not already taken.
    No transaction is held during the model call (as in routers/chats.py)."""
    name = dimension_spacing(body.name_th.strip())
    if not name:
        raise bad_request("ใส่ชื่อสินค้าก่อน แล้วค่อยสร้างรหัส")
    with pool.connection() as conn, conn.transaction():
        existing = conn.execute("SELECT sku, name_th FROM products ORDER BY sku").fetchall()
    try:
        sku = suggest(name, body.unit.strip(), existing)
    except SkuUnavailable as e:
        raise HTTPException(status_code=502, detail=str(e)) from None
    with pool.connection() as conn, conn.transaction():  # re-read: a product may have been added meanwhile
        taken = {r["sku"] for r in conn.execute("SELECT sku FROM products").fetchall()}
    return {"sku": unique(sku, taken)}


@router.put("/{product_id}", response_model=Product)
def update_product(product_id: int, body: ProductIn, conn: Connection = Depends(get_conn)):
    row = conn.execute(
        """UPDATE products SET sku = %(sku)s, name_th = %(name_th)s, unit = %(unit)s, aliases = %(aliases)s,
                               printed_name = %(printed_name)s,
                               stock_count = %(stock_count)s, stock_date = %(stock_date)s
           WHERE id = %(id)s RETURNING id""",
        {**clean(conn, body, product_id), "id": product_id},
    ).fetchone()
    if not row:
        raise not_found("สินค้า")
    return fetch_product(conn, product_id)


@router.delete("/{product_id}", status_code=204)
def delete_product(product_id: int, conn: Connection = Depends(get_conn)):
    used = conn.execute(
        """SELECT EXISTS (SELECT 1 FROM bill_lines WHERE product_id = %(id)s)
                OR EXISTS (SELECT 1 FROM purchase_lines WHERE product_id = %(id)s) AS used""",
        {"id": product_id},
    ).fetchone()
    if used["used"]:
        raise conflict("ลบไม่ได้: สินค้านี้อยู่ในบิลหรือใบนำเข้าแล้ว")
    if not conn.execute("DELETE FROM products WHERE id = %s RETURNING id", (product_id,)).fetchone():
        raise not_found("สินค้า")
    return Response(status_code=204)
