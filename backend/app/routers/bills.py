from fastapi import APIRouter, Depends, Response
from psycopg import Connection

from ..bill_pdf import bill_pdf
from ..db import get_conn
from ..errors import bad_request, money, not_found, percent, positive_number
from ..schemas import Bill, BillIn

router = APIRouter(prefix="/bills", tags=["bills"])

# A bill with its lines, in the order they were entered.
SELECT_BILLS = """
    SELECT b.id, b.customer_id, b.date::text AS date, b.note,
           coalesce(
               (SELECT json_agg(json_build_object(
                           'product_id', l.product_id,
                           'volume', l.volume::text,
                           'unit_price', l.unit_price::text,
                           'discount', trim_scale(l.discount)::text) ORDER BY l.position)
                  FROM bill_lines l WHERE l.bill_id = b.id),
               '[]'::json) AS lines
    FROM bills b
"""


def clean_lines(conn: Connection, body: BillIn) -> list[tuple]:
    if not conn.execute("SELECT 1 FROM customers WHERE id = %s", (body.customer_id,)).fetchone():
        raise bad_request("ไม่พบลูกค้า")
    if not body.lines:
        raise bad_request("ยังไม่มีสินค้าในบิล")
    ids = list({l.product_id for l in body.lines})
    names = {
        r["id"]: r["name_th"]
        for r in conn.execute("SELECT id, name_th FROM products WHERE id = ANY(%s)", (ids,)).fetchall()
    }
    rows = []
    for position, line in enumerate(body.lines):
        name = names.get(line.product_id)
        if name is None:
            raise bad_request("ไม่พบสินค้า")
        volume = positive_number(line.volume, f"จำนวนไม่ถูกต้อง: {name}")
        unit_price = money(line.unit_price, f"ราคาไม่ถูกต้อง: {name}")
        discount = percent(line.discount, f"ส่วนลดไม่ถูกต้อง (0–100%): {name}")
        rows.append((position, line.product_id, volume, unit_price, discount))
    return rows


def insert_lines(conn: Connection, bill_id: int, rows: list[tuple]) -> None:
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO bill_lines (bill_id, position, product_id, volume, unit_price, discount)"
            " VALUES (%s, %s, %s, %s, %s, %s)",
            [(bill_id, *row) for row in rows],
        )


def fetch_bill(conn: Connection, bill_id: int) -> dict:
    return conn.execute(SELECT_BILLS + " WHERE b.id = %s", (bill_id,)).fetchone()


@router.get("", response_model=list[Bill])
def list_bills(conn: Connection = Depends(get_conn)):
    return conn.execute(SELECT_BILLS + " ORDER BY b.date DESC, b.id DESC").fetchall()


@router.get("/{bill_id}/pdf", response_class=Response)
def download_bill_pdf(bill_id: int, conn: Connection = Depends(get_conn)):
    """The bill as a printable delivery note (ใบส่งสินค้าชั่วคราว) with signature boxes."""
    bill = fetch_bill(conn, bill_id)
    if not bill:
        raise not_found("บิล")
    customer = conn.execute("SELECT name FROM customers WHERE id = %s", (bill["customer_id"],)).fetchone()
    ids = [l["product_id"] for l in bill["lines"]]
    products = {
        r["id"]: r
        for r in conn.execute("SELECT id, sku, name_th, unit FROM products WHERE id = ANY(%s)", (ids,)).fetchall()
    }
    pdf = bill_pdf(bill, customer["name"] if customer else "?", products)
    return Response(
        pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="B-{bill_id}.pdf"'},
    )


@router.post("", response_model=Bill, status_code=201)
def create_bill(body: BillIn, conn: Connection = Depends(get_conn)):
    rows = clean_lines(conn, body)
    bill_id = conn.execute(
        "INSERT INTO bills (customer_id, date, note) VALUES (%s, %s, %s) RETURNING id",
        (body.customer_id, body.date, body.note.strip()),
    ).fetchone()["id"]
    insert_lines(conn, bill_id, rows)
    return fetch_bill(conn, bill_id)


@router.put("/{bill_id}", response_model=Bill)
def update_bill(bill_id: int, body: BillIn, conn: Connection = Depends(get_conn)):
    rows = clean_lines(conn, body)
    updated = conn.execute(
        "UPDATE bills SET customer_id = %s, date = %s, note = %s WHERE id = %s RETURNING id",
        (body.customer_id, body.date, body.note.strip(), bill_id),
    ).fetchone()
    if not updated:
        raise not_found("บิล")
    conn.execute("DELETE FROM bill_lines WHERE bill_id = %s", (bill_id,))
    insert_lines(conn, bill_id, rows)
    return fetch_bill(conn, bill_id)


@router.delete("/{bill_id}", status_code=204)
def delete_bill(bill_id: int, conn: Connection = Depends(get_conn)):
    if not conn.execute("DELETE FROM bills WHERE id = %s RETURNING id", (bill_id,)).fetchone():
        raise not_found("บิล")
    return Response(status_code=204)
