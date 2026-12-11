"""Customers and suppliers: names with aliases, and each one's balance (billed - paid).
One router per side (app/sides.py): /customers and /suppliers.
"""
import re

from fastapi import APIRouter, Depends, Response
from psycopg import Connection

from ..db import get_conn
from ..errors import bad_request, conflict, not_found
from ..report_pdf import MAX_MONTHS, report_pdf
from ..schemas import Balance, Party, PartyIn
from ..sides import CUSTOMERS, SIDES, Side


def balance_sql(side: Side) -> str:
    """billed: the sum of the party's bill lines; paid: the sum of their payments. Parameter: %(id)s."""
    return f"""
    SELECT round(billed, 2)::text AS billed,
           round(paid, 2)::text AS paid,
           round(billed - paid, 2)::text AS balance
    FROM (
        SELECT
            (SELECT coalesce(sum(l.amount), 0)
               FROM {side.bills} b JOIN {side.lines} l ON l.{side.bill_id} = b.id
              WHERE b.{side.party_id} = %(id)s) AS billed,
            (SELECT coalesce(sum(amount), 0) FROM {side.payments} WHERE {side.party_id} = %(id)s) AS paid
    ) t
"""


BALANCE_SQL = balance_sql(CUSTOMERS)  # a customer's balance, also used by the chat tools


def require_party(conn: Connection, side: Side, party_id: int) -> None:
    if not conn.execute(f"SELECT 1 FROM {side.parties} WHERE id = %s", (party_id,)).fetchone():
        raise not_found(side.party_th)


_MONTH = re.compile(r"(\d{4})-(\d{2})")


def parse_month(text: str) -> tuple[int, int]:
    """'2026-04' -> (2026, 4) (Western year)."""
    m = _MONTH.fullmatch(text.strip())
    if not m or not 1 <= int(m.group(2)) <= 12:
        raise bad_request("เดือนไม่ถูกต้อง")
    return int(m.group(1)), int(m.group(2))


def month_range(start: str, end: str) -> list[tuple[int, int]]:
    """Every (year, month) from start to end, both included; at most MAX_MONTHS."""
    (y, m), last = parse_month(start), parse_month(end)
    if (y, m) > last:
        raise bad_request("เดือนเริ่มต้นต้องไม่หลังเดือนสิ้นสุด")
    months = []
    while (y, m) <= last:
        months.append((y, m))
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    if len(months) > MAX_MONTHS:
        raise bad_request(f"เลือกได้ไม่เกิน {MAX_MONTHS} เดือน")
    return months


def router_for(side: Side) -> APIRouter:
    router = APIRouter(prefix=f"/{side.parties}", tags=[side.parties])
    table, th = side.parties, side.party_th

    def clean(conn: Connection, body: PartyIn, own_id: int | None = None) -> tuple[str, list[str]]:
        name = body.name.strip()
        if not name:
            raise bad_request(f"ต้องใส่ชื่อ{th}")
        taken = conn.execute(
            f"SELECT 1 FROM {table} WHERE name = %s AND id IS DISTINCT FROM %s", (name, own_id)
        ).fetchone()
        if taken:
            raise conflict(f"มี{th}ชื่อนี้แล้ว")
        return name, [a.strip() for a in body.aliases if a.strip()]

    @router.get("", response_model=list[Party])
    def list_parties(conn: Connection = Depends(get_conn)):
        return conn.execute(f"SELECT id, name, aliases FROM {table} ORDER BY name").fetchall()

    @router.post("", response_model=Party, status_code=201)
    def create_party(body: PartyIn, conn: Connection = Depends(get_conn)):
        return conn.execute(
            f"INSERT INTO {table} (name, aliases) VALUES (%s, %s) RETURNING id, name, aliases",
            clean(conn, body),
        ).fetchone()

    @router.put("/{party_id}", response_model=Party)
    def update_party(party_id: int, body: PartyIn, conn: Connection = Depends(get_conn)):
        row = conn.execute(
            f"UPDATE {table} SET name = %s, aliases = %s WHERE id = %s RETURNING id, name, aliases",
            (*clean(conn, body, party_id), party_id),
        ).fetchone()
        if not row:
            raise not_found(th)
        return row

    @router.delete("/{party_id}", status_code=204)
    def delete_party(party_id: int, conn: Connection = Depends(get_conn)):
        used = conn.execute(
            f"""SELECT EXISTS (SELECT 1 FROM {side.bills} WHERE {side.party_id} = %(id)s)
                    OR EXISTS (SELECT 1 FROM {side.payments} WHERE {side.party_id} = %(id)s) AS used""",
            {"id": party_id},
        ).fetchone()
        if used["used"]:
            raise conflict(f"ลบไม่ได้: {th}นี้มี{side.bill_th}หรือ{side.payment_th}แล้ว")
        if not conn.execute(f"DELETE FROM {table} WHERE id = %s RETURNING id", (party_id,)).fetchone():
            raise not_found(th)
        return Response(status_code=204)

    @router.get("/{party_id}/balance", response_model=Balance)
    def get_balance(party_id: int, conn: Connection = Depends(get_conn)):
        require_party(conn, side, party_id)
        return conn.execute(balance_sql(side), {"id": party_id}).fetchone()

    if side.pdf:
        @router.get("/{party_id}/report", response_class=Response)
        def download_report(party_id: int, start: str, end: str, conn: Connection = Depends(get_conn)):
            """What the party bought from month start to month end (YYYY-MM, both included) as a PDF:
            one row per product (its printed name if set), one column per month, the volume summed."""
            months = month_range(start, end)
            party = conn.execute(f"SELECT name FROM {table} WHERE id = %s", (party_id,)).fetchone()
            if not party:
                raise not_found(th)
            (y0, m0), (y1, m1) = months[0], months[-1]
            after = (y1 + 1, 1) if m1 == 12 else (y1, m1 + 1)
            found = conn.execute(
                f"""SELECT p.id, coalesce(nullif(p.printed_name, ''), p.name_th) AS name, p.unit,
                           extract(year FROM b.date)::int AS year, extract(month FROM b.date)::int AS month,
                           sum(l.volume) AS volume
                    FROM {side.bills} b
                    JOIN {side.lines} l ON l.{side.bill_id} = b.id
                    JOIN products p ON p.id = l.product_id
                    WHERE b.{side.party_id} = %s AND b.date >= make_date(%s, %s, 1) AND b.date < make_date(%s, %s, 1)
                    GROUP BY p.id, year, month
                    ORDER BY name, p.id""",
                (party_id, y0, m0, *after),
            ).fetchall()
            rows: dict[int, dict] = {}
            for r in found:
                row = rows.setdefault(r["id"], {"name": r["name"], "unit": r["unit"], "volumes": {}})
                row["volumes"][(r["year"], r["month"])] = r["volume"]
            pdf = report_pdf(party["name"], months, list(rows.values()))
            return Response(
                pdf,
                media_type="application/pdf",
                headers={"Content-Disposition": f'attachment; filename="report-{party_id}-{start}-{end}.pdf"'},
            )

    return router


routers = [router_for(side) for side in SIDES]
