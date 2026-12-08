import re

from fastapi import APIRouter, Depends, Response
from psycopg import Connection

from ..db import get_conn
from ..errors import bad_request, conflict, not_found
from ..schemas import Product, ProductIn

router = APIRouter(prefix="/products", tags=["products"])

# Dimensions get spaces around the x: "½x1¼" -> "½ x 1¼", "ครึ่ง x3" -> "ครึ่ง x 3" (as in sql/14_dimension_spacing.sql).
_DIGIT = "0-9¼½¾⅛⅜⅝⅞"
_DIM_BETWEEN = re.compile(rf"([{_DIGIT}]) *[xX×] *(?=[{_DIGIT}])")
_DIM_AFTER_SPACE = re.compile(rf"(\s)[xX×](?=[{_DIGIT}])")


def dimension_spacing(name: str) -> str:
    return _DIM_AFTER_SPACE.sub(r"\1x ", _DIM_BETWEEN.sub(r"\1 x ", name))


COLUMNS = "id, sku, name_th, unit, aliases"


def clean(conn: Connection, body: ProductIn, own_id: int | None = None) -> tuple[str, str, str, str]:
    sku, name_th, unit = body.sku.strip(), dimension_spacing(body.name_th.strip()), body.unit.strip()
    aliases = " ".join(body.aliases.split())  # one line, single spaces
    if not sku or not name_th:
        raise bad_request("ต้องใส่รหัสและชื่อสินค้า")
    taken = conn.execute(
        "SELECT 1 FROM products WHERE sku = %s AND id IS DISTINCT FROM %s", (sku, own_id)
    ).fetchone()
    if taken:
        raise conflict(f"รหัส {sku} มีอยู่แล้ว")
    return sku, name_th, unit, aliases


@router.get("", response_model=list[Product])
def list_products(conn: Connection = Depends(get_conn)):
    return conn.execute(f"SELECT {COLUMNS} FROM products ORDER BY sku").fetchall()


@router.post("", response_model=Product, status_code=201)
def create_product(body: ProductIn, conn: Connection = Depends(get_conn)):
    return conn.execute(
        f"INSERT INTO products (sku, name_th, unit, aliases) VALUES (%s, %s, %s, %s) RETURNING {COLUMNS}",
        clean(conn, body),
    ).fetchone()


@router.put("/{product_id}", response_model=Product)
def update_product(product_id: int, body: ProductIn, conn: Connection = Depends(get_conn)):
    row = conn.execute(
        f"UPDATE products SET sku = %s, name_th = %s, unit = %s, aliases = %s WHERE id = %s RETURNING {COLUMNS}",
        (*clean(conn, body, product_id), product_id),
    ).fetchone()
    if not row:
        raise not_found("สินค้า")
    return row


@router.delete("/{product_id}", status_code=204)
def delete_product(product_id: int, conn: Connection = Depends(get_conn)):
    if conn.execute("SELECT 1 FROM bill_lines WHERE product_id = %s LIMIT 1", (product_id,)).fetchone():
        raise conflict("ลบไม่ได้: สินค้านี้อยู่ในบิลแล้ว")
    if not conn.execute("DELETE FROM products WHERE id = %s RETURNING id", (product_id,)).fetchone():
        raise not_found("สินค้า")
    return Response(status_code=204)
