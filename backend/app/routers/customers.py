from fastapi import APIRouter, Depends, Response
from psycopg import Connection

from ..db import get_conn
from ..errors import bad_request, conflict, not_found
from ..schemas import Balance, Customer, CustomerIn

router = APIRouter(prefix="/customers", tags=["customers"])


def clean(body: CustomerIn) -> tuple[str, list[str]]:
    name = body.name.strip()
    if not name:
        raise bad_request("ต้องใส่ชื่อลูกค้า")
    aliases = [a.strip() for a in body.aliases if a.strip()]
    return name, aliases


def check_name_free(conn: Connection, name: str, own_id: int | None = None) -> None:
    taken = conn.execute(
        "SELECT 1 FROM customers WHERE name = %s AND id IS DISTINCT FROM %s", (name, own_id)
    ).fetchone()
    if taken:
        raise conflict("มีลูกค้าชื่อนี้แล้ว")


def require_customer(conn: Connection, customer_id: int) -> None:
    if not conn.execute("SELECT 1 FROM customers WHERE id = %s", (customer_id,)).fetchone():
        raise not_found("ลูกค้า")


@router.get("", response_model=list[Customer])
def list_customers(conn: Connection = Depends(get_conn)):
    return conn.execute("SELECT id, name, aliases FROM customers ORDER BY name").fetchall()


@router.post("", response_model=Customer, status_code=201)
def create_customer(body: CustomerIn, conn: Connection = Depends(get_conn)):
    name, aliases = clean(body)
    check_name_free(conn, name)
    return conn.execute(
        "INSERT INTO customers (name, aliases) VALUES (%s, %s) RETURNING id, name, aliases",
        (name, aliases),
    ).fetchone()


@router.put("/{customer_id}", response_model=Customer)
def update_customer(customer_id: int, body: CustomerIn, conn: Connection = Depends(get_conn)):
    name, aliases = clean(body)
    check_name_free(conn, name, customer_id)
    row = conn.execute(
        "UPDATE customers SET name = %s, aliases = %s WHERE id = %s RETURNING id, name, aliases",
        (name, aliases, customer_id),
    ).fetchone()
    if not row:
        raise not_found("ลูกค้า")
    return row


@router.delete("/{customer_id}", status_code=204)
def delete_customer(customer_id: int, conn: Connection = Depends(get_conn)):
    used = conn.execute(
        """SELECT EXISTS (SELECT 1 FROM bills WHERE customer_id = %(id)s)
               OR EXISTS (SELECT 1 FROM payments WHERE customer_id = %(id)s) AS used""",
        {"id": customer_id},
    ).fetchone()
    if used["used"]:
        raise conflict("ลบไม่ได้: ลูกค้านี้มีบิลหรือการชำระเงินแล้ว")
    if not conn.execute("DELETE FROM customers WHERE id = %s RETURNING id", (customer_id,)).fetchone():
        raise not_found("ลูกค้า")
    return Response(status_code=204)


BALANCE_SQL = """
    SELECT round(billed, 2)::text AS billed,
           round(paid, 2)::text AS paid,
           round(billed - paid, 2)::text AS balance
    FROM (
        SELECT
            (SELECT coalesce(sum(l.amount), 0)
               FROM bills b JOIN bill_lines l ON l.bill_id = b.id
              WHERE b.customer_id = %(id)s) AS billed,
            (SELECT coalesce(sum(amount), 0) FROM payments WHERE customer_id = %(id)s) AS paid
    ) t
"""


def balance_of(conn: Connection, customer_id: int) -> dict:
    return conn.execute(BALANCE_SQL, {"id": customer_id}).fetchone()


@router.get("/{customer_id}/balance", response_model=Balance)
def get_balance(customer_id: int, conn: Connection = Depends(get_conn)):
    require_customer(conn, customer_id)
    return balance_of(conn, customer_id)
