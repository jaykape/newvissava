"""Prices are not stored: a customer's price for a product is what they were charged on past bills.
Read-only. The composite indexes bills (customer_id, date DESC, id DESC) and
bill_lines (product_id, bill_id) INCLUDE (unit_price) serve these queries (sql/01_schema.sql).
"""
import datetime as dt

from fastapi import APIRouter, Depends
from psycopg import Connection

from ..db import get_conn
from ..schemas import PricePoint

router = APIRouter(tags=["prices"])

COLUMNS = """b.id AS bill_id, b.date::text AS date, l.product_id,
             l.volume::text AS volume, l.unit_price::text AS unit_price"""


@router.get("/customers/{customer_id}/prices", response_model=list[PricePoint])
def latest_prices(customer_id: int, date: dt.date | None = None, conn: Connection = Depends(get_conn)):
    """The customer's latest price for each product they have bought, from bills on or before `date`
    (all bills if no date). The bill editor fills new lines from this."""
    return conn.execute(
        f"""SELECT DISTINCT ON (l.product_id) {COLUMNS}
            FROM bills b JOIN bill_lines l ON l.bill_id = b.id
            WHERE b.customer_id = %(customer_id)s
              AND (%(date)s::date IS NULL OR b.date <= %(date)s::date)
            ORDER BY l.product_id, b.date DESC, b.id DESC, l.position DESC""",
        {"customer_id": customer_id, "date": date},
    ).fetchall()


@router.get("/customers/{customer_id}/products/{product_id}/prices", response_model=list[PricePoint])
def price_history(customer_id: int, product_id: int, conn: Connection = Depends(get_conn)):
    """Every bill line of this product for this customer, newest first: the first row is the latest price."""
    return conn.execute(
        f"""SELECT {COLUMNS}
            FROM bill_lines l JOIN bills b ON b.id = l.bill_id
            WHERE l.product_id = %s AND b.customer_id = %s
            ORDER BY b.date DESC, b.id DESC, l.position""",
        (product_id, customer_id),
    ).fetchall()
