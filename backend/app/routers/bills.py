"""Bills to customers (/bills) and incoming batches from suppliers (/purchases, นำเข้า).
One router per side; only customer bills have a PDF.
"""
import re

from fastapi import APIRouter, Depends, Response
from psycopg import Connection

from ..bill_pdf import bill_pdf
from ..db import get_conn
from ..errors import bad_request, conflict, money, not_found, percent, positive_number
from ..schemas import Bill, BillIn
from ..sides import SIDES, Side

# An old paper bill's number: digits, maybe split by slashes, e.g. "091/2453" (as the DB check).
OLD_ID = re.compile(r"^[0-9]+(?:/[0-9]+)*$")


def router_for(side: Side) -> APIRouter:
    router = APIRouter(prefix=f"/{side.bills}", tags=[side.bills])
    th = side.bill_th

    # A bill with its lines, in the order they were entered.
    select_bills = f"""
        SELECT b.id, b.{side.party_id} AS party_id, b.date::text AS date, b.note, b.old_id,
               coalesce(
                   (SELECT json_agg(json_build_object(
                               'product_id', l.product_id,
                               'volume', l.volume::text,
                               'unit_price', l.unit_price::text,
                               'discount', trim_scale(l.discount)::text) ORDER BY l.position)
                      FROM {side.lines} l WHERE l.{side.bill_id} = b.id),
                   '[]'::json) AS lines
        FROM {side.bills} b
    """

    def clean_lines(conn: Connection, body: BillIn) -> list[tuple]:
        if not conn.execute(f"SELECT 1 FROM {side.parties} WHERE id = %s", (body.party_id,)).fetchone():
            raise bad_request(f"ไม่พบ{side.party_th}")
        if not body.lines:
            raise bad_request(f"ยังไม่มีสินค้าใน{th}")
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

    def clean_old_id(conn: Connection, body: BillIn, own_id: int | None = None) -> str | None:
        """The old paper bill number, or None if blank. 409 if another bill already has it."""
        old_id = (body.old_id or "").strip()
        if not old_id:
            return None
        if not OLD_ID.fullmatch(old_id):
            raise bad_request("เลขที่บิลเก่าใส่ได้เฉพาะตัวเลขและ / เช่น 091/2453")
        taken = conn.execute(
            f"SELECT id FROM {side.bills} WHERE old_id = %s AND id IS DISTINCT FROM %s", (old_id, own_id)
        ).fetchone()
        if taken:
            raise conflict(f"เลขที่บิลเก่า {old_id} มีอยู่แล้วใน{th} {side.id_prefix}{taken['id']}")
        return old_id

    def insert_lines(conn: Connection, bill_id: int, rows: list[tuple]) -> None:
        with conn.cursor() as cur:
            cur.executemany(
                f"INSERT INTO {side.lines} ({side.bill_id}, position, product_id, volume, unit_price, discount)"
                " VALUES (%s, %s, %s, %s, %s, %s)",
                [(bill_id, *row) for row in rows],
            )

    def fetch_bill(conn: Connection, bill_id: int) -> dict:
        return conn.execute(select_bills + " WHERE b.id = %s", (bill_id,)).fetchone()

    @router.get("", response_model=list[Bill])
    def list_bills(conn: Connection = Depends(get_conn)):
        # Newest first: by date, then by old bill number compared number by number ("091/2453" -> {91, 2453};
        # none counts as 0, so those come after the numbered ones), then by id.
        return conn.execute(
            select_bills + """ ORDER BY b.date DESC,
                                        coalesce(string_to_array(b.old_id, '/')::numeric[], '{0}') DESC,
                                        b.id DESC"""
        ).fetchall()

    if side.pdf:
        @router.get("/{bill_id}/pdf", response_class=Response)
        def download_bill_pdf(bill_id: int, conn: Connection = Depends(get_conn)):
            """The bill as a printable delivery note (ใบส่งสินค้าชั่วคราว) with signature boxes."""
            bill = fetch_bill(conn, bill_id)
            if not bill:
                raise not_found(th)
            party = conn.execute(f"SELECT name FROM {side.parties} WHERE id = %s", (bill["party_id"],)).fetchone()
            ids = [l["product_id"] for l in bill["lines"]]
            products = {
                r["id"]: r
                for r in conn.execute(
                    "SELECT id, sku, coalesce(nullif(printed_name, ''), name_th) AS name_th, unit FROM products WHERE id = ANY(%s)", (ids,)
                ).fetchall()
            }
            pdf = bill_pdf(bill, party["name"] if party else "?", products)
            return Response(
                pdf,
                media_type="application/pdf",
                headers={"Content-Disposition": f'attachment; filename="B-{bill_id}.pdf"'},
            )

    @router.post("", response_model=Bill, status_code=201)
    def create_bill(body: BillIn, conn: Connection = Depends(get_conn)):
        rows = clean_lines(conn, body)
        old_id = clean_old_id(conn, body)
        bill_id = conn.execute(
            f"INSERT INTO {side.bills} ({side.party_id}, date, note, old_id) VALUES (%s, %s, %s, %s) RETURNING id",
            (body.party_id, body.date, body.note.strip(), old_id),
        ).fetchone()["id"]
        insert_lines(conn, bill_id, rows)
        return fetch_bill(conn, bill_id)

    @router.put("/{bill_id}", response_model=Bill)
    def update_bill(bill_id: int, body: BillIn, conn: Connection = Depends(get_conn)):
        rows = clean_lines(conn, body)
        old_id = clean_old_id(conn, body, bill_id)
        updated = conn.execute(
            f"UPDATE {side.bills} SET {side.party_id} = %s, date = %s, note = %s, old_id = %s"
            " WHERE id = %s RETURNING id",
            (body.party_id, body.date, body.note.strip(), old_id, bill_id),
        ).fetchone()
        if not updated:
            raise not_found(th)
        conn.execute(f"DELETE FROM {side.lines} WHERE {side.bill_id} = %s", (bill_id,))
        insert_lines(conn, bill_id, rows)
        return fetch_bill(conn, bill_id)

    @router.delete("/{bill_id}", status_code=204)
    def delete_bill(bill_id: int, conn: Connection = Depends(get_conn)):
        if not conn.execute(f"DELETE FROM {side.bills} WHERE id = %s RETURNING id", (bill_id,)).fetchone():
            raise not_found(th)
        return Response(status_code=204)

    return router


routers = [router_for(side) for side in SIDES]
