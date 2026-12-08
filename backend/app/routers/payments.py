from fastapi import APIRouter, Depends, Response
from psycopg import Connection

from ..db import get_conn
from ..errors import bad_request, money, not_found
from ..schemas import Payment, PaymentIn

router = APIRouter(tags=["payments"])

COLUMNS = "id, customer_id, type::text AS type, date::text AS date, amount::text AS amount, note"


def clean(conn: Connection, body: PaymentIn) -> dict:
    if not conn.execute("SELECT 1 FROM customers WHERE id = %s", (body.customer_id,)).fetchone():
        raise bad_request("ไม่พบลูกค้า")
    amount = money(body.amount, "จำนวนเงินไม่ถูกต้อง")
    if amount <= 0:
        raise bad_request("จำนวนเงินไม่ถูกต้อง")
    return {
        "customer_id": body.customer_id,
        "type": body.type,
        "date": body.date,
        "amount": amount,
        "note": body.note.strip(),
    }


@router.get("/customers/{customer_id}/payments", response_model=list[Payment])
def customer_payments(customer_id: int, conn: Connection = Depends(get_conn)):
    return conn.execute(
        f"SELECT {COLUMNS} FROM payments WHERE customer_id = %s ORDER BY date DESC, id DESC",
        (customer_id,),
    ).fetchall()


@router.post("/payments", response_model=Payment, status_code=201)
def create_payment(body: PaymentIn, conn: Connection = Depends(get_conn)):
    return conn.execute(
        f"""INSERT INTO payments (customer_id, type, date, amount, note)
            VALUES (%(customer_id)s, %(type)s, %(date)s, %(amount)s, %(note)s) RETURNING {COLUMNS}""",
        clean(conn, body),
    ).fetchone()


@router.put("/payments/{payment_id}", response_model=Payment)
def update_payment(payment_id: int, body: PaymentIn, conn: Connection = Depends(get_conn)):
    row = conn.execute(
        f"""UPDATE payments SET customer_id = %(customer_id)s, type = %(type)s, date = %(date)s,
                                amount = %(amount)s, note = %(note)s
            WHERE id = %(id)s RETURNING {COLUMNS}""",
        {**clean(conn, body), "id": payment_id},
    ).fetchone()
    if not row:
        raise not_found("การชำระเงิน")
    return row


@router.delete("/payments/{payment_id}", status_code=204)
def delete_payment(payment_id: int, conn: Connection = Depends(get_conn)):
    if not conn.execute("DELETE FROM payments WHERE id = %s RETURNING id", (payment_id,)).fetchone():
        raise not_found("การชำระเงิน")
    return Response(status_code=204)
