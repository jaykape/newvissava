"""Prices are not stored: a party's price for a product is what was on their past bills
(a customer's selling price, or a supplier's cost price). Read-only, one router per side.
The composite indexes on bills/purchases (party, date DESC, id DESC) and on the lines
(product_id, bill) INCLUDE (unit_price) serve these queries (sql/01_schema.sql).
"""
import datetime as dt

from fastapi import APIRouter, Depends
from psycopg import Connection

from ..db import get_conn
from ..schemas import PricePoint
from ..sides import SIDES, Side


def router_for(side: Side) -> APIRouter:
    router = APIRouter(tags=[f"{side.parties} prices"])
    columns = """b.id AS bill_id, b.date::text AS date, l.product_id,
                 l.volume::text AS volume, l.unit_price::text AS unit_price"""
    joined = f"{side.bills} b JOIN {side.lines} l ON l.{side.bill_id} = b.id"

    @router.get(f"/{side.parties}/{{party_id}}/prices", response_model=list[PricePoint])
    def latest_prices(party_id: int, date: dt.date | None = None, conn: Connection = Depends(get_conn)):
        """The latest price for each product on this party's bills on or before `date`
        (all bills if no date). The bill editor fills new lines from this."""
        return conn.execute(
            f"""SELECT DISTINCT ON (l.product_id) {columns}
                FROM {joined}
                WHERE b.{side.party_id} = %(party_id)s
                  AND (%(date)s::date IS NULL OR b.date <= %(date)s::date)
                ORDER BY l.product_id, b.date DESC, b.id DESC, l.position DESC""",
            {"party_id": party_id, "date": date},
        ).fetchall()

    @router.get(f"/{side.parties}/{{party_id}}/products/{{product_id}}/prices", response_model=list[PricePoint])
    def price_history(party_id: int, product_id: int, conn: Connection = Depends(get_conn)):
        """Every line of this product on this party's bills, newest first: the first row is the latest price."""
        return conn.execute(
            f"""SELECT {columns}
                FROM {joined}
                WHERE l.product_id = %s AND b.{side.party_id} = %s
                ORDER BY b.date DESC, b.id DESC, l.position""",
            (product_id, party_id),
        ).fetchall()

    return router


routers = [router_for(side) for side in SIDES]
