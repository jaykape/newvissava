"""Payments: from customers (/payments) and to suppliers (/supplier-payments). One router per side."""
from fastapi import APIRouter, Depends, Response
from psycopg import Connection

from ..db import get_conn
from ..errors import bad_request, money, not_found
from ..schemas import Payment, PaymentIn
from ..sides import SIDES, Side


def router_for(side: Side) -> APIRouter:
    router = APIRouter(tags=[side.payments_url])
    table, th = side.payments, side.payment_th
    columns = f"id, {side.party_id} AS party_id, type::text AS type, date::text AS date, amount::text AS amount, note"

    def clean(conn: Connection, body: PaymentIn) -> dict:
        if not conn.execute(f"SELECT 1 FROM {side.parties} WHERE id = %s", (body.party_id,)).fetchone():
            raise bad_request(f"ไม่พบ{side.party_th}")
        amount = money(body.amount, "จำนวนเงินไม่ถูกต้อง")
        if amount <= 0:
            raise bad_request("จำนวนเงินไม่ถูกต้อง")
        return {
            "party_id": body.party_id,
            "type": body.type,
            "date": body.date,
            "amount": amount,
            "note": body.note.strip(),
        }

    @router.get(f"/{side.parties}/{{party_id}}/payments", response_model=list[Payment])
    def party_payments(party_id: int, conn: Connection = Depends(get_conn)):
        return conn.execute(
            f"SELECT {columns} FROM {table} WHERE {side.party_id} = %s ORDER BY date DESC, id DESC",
            (party_id,),
        ).fetchall()

    @router.post(f"/{side.payments_url}", response_model=Payment, status_code=201)
    def create_payment(body: PaymentIn, conn: Connection = Depends(get_conn)):
        return conn.execute(
            f"""INSERT INTO {table} ({side.party_id}, type, date, amount, note)
                VALUES (%(party_id)s, %(type)s, %(date)s, %(amount)s, %(note)s) RETURNING {columns}""",
            clean(conn, body),
        ).fetchone()

    @router.put(f"/{side.payments_url}/{{payment_id}}", response_model=Payment)
    def update_payment(payment_id: int, body: PaymentIn, conn: Connection = Depends(get_conn)):
        row = conn.execute(
            f"""UPDATE {table} SET {side.party_id} = %(party_id)s, type = %(type)s, date = %(date)s,
                                   amount = %(amount)s, note = %(note)s
                WHERE id = %(id)s RETURNING {columns}""",
            {**clean(conn, body), "id": payment_id},
        ).fetchone()
        if not row:
            raise not_found(th)
        return row

    @router.delete(f"/{side.payments_url}/{{payment_id}}", status_code=204)
    def delete_payment(payment_id: int, conn: Connection = Depends(get_conn)):
        if not conn.execute(f"DELETE FROM {table} WHERE id = %s RETURNING id", (payment_id,)).fetchone():
            raise not_found(th)
        return Response(status_code=204)

    return router


routers = [router_for(side) for side in SIDES]
