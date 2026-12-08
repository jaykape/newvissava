"""Read-only tools for the chat assistant (app/chat_agent.py).

The model never writes SQL: each tool runs one fixed query here, with typed parameters.
Every tool also runs inside a READ ONLY transaction, so even a mistake here cannot change data.
Money and volumes come back as decimal strings ("1250.00"), dates as "YYYY-MM-DD".
"""
import datetime as dt
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Literal

from langchain.tools import tool
from psycopg import Connection

from .db import pool
from .routers.customers import BALANCE_SQL
from .routers.products import dimension_spacing

MAX_ROWS = 100  # the most rows any tool returns, to keep answers small


@contextmanager
def read_only() -> Iterator[Connection]:
    with pool.connection() as conn:
        with conn.transaction():
            conn.execute("SET TRANSACTION READ ONLY")
            yield conn


def tokens(query: str) -> list[str]:
    """Search words, as the app's search boxes use them: every word must appear, any order, any case.
    Dimensions are spaced the way product names are saved, so "½x1" finds "L ½ x 1"."""
    return dimension_spacing(query.strip().lower()).split()


def limit(n: int) -> int:
    return max(1, min(n, MAX_ROWS))


# Every word of %(tokens)s appears in the text (plain substring match: no LIKE wildcards).
MATCHES_ALL = "coalesce((SELECT bool_and(strpos(lower({text}), t) > 0) FROM unnest(%(tokens)s::text[]) AS t), true)"


@tool
def find_customers(query: str = "") -> list[dict]:
    """Find customers by name or other name (alias). Every word of `query` must match; empty lists all.
    Use it to turn a customer name the user typed into a customer_id for the other tools."""
    with read_only() as conn:
        return conn.execute(
            f"""SELECT id, name, aliases FROM customers c
                WHERE {MATCHES_ALL.format(text="c.name || ' ' || array_to_string(c.aliases, ' ')")}
                ORDER BY name LIMIT {MAX_ROWS}""",
            {"tokens": tokens(query)},
        ).fetchall()


@tool
def find_products(query: str) -> list[dict]:
    """Find products by Thai name, SKU or other name. Every word of `query` must match, e.g. "L ½ ชา" or
    "มุ้งไนลอน 36". Use it to turn a product the user named into a product_id for the other tools."""
    with read_only() as conn:
        return conn.execute(
            f"""SELECT id, sku, name_th, unit, aliases FROM products p
                WHERE {MATCHES_ALL.format(text="p.name_th || ' ' || p.sku || ' ' || p.aliases")}
                ORDER BY sku LIMIT {MAX_ROWS}""",
            {"tokens": tokens(query)},
        ).fetchall()


@tool
def customer_balance(customer_id: int) -> dict:
    """What one customer was billed in total, has paid in total, and still owes (balance = billed - paid)."""
    with read_only() as conn:
        customer = conn.execute("SELECT id, name FROM customers WHERE id = %s", (customer_id,)).fetchone()
        if not customer:
            return {"error": f"no customer with id {customer_id}"}
        return {**customer, **conn.execute(BALANCE_SQL, {"id": customer_id}).fetchone()}


@tool
def customers_who_owe() -> list[dict]:
    """Every customer who still owes money (balance > 0), largest balance first, with billed and paid totals."""
    with read_only() as conn:
        return conn.execute(
            f"""SELECT id, name, round(billed, 2)::text AS billed, round(paid, 2)::text AS paid,
                       round(billed - paid, 2)::text AS balance
                FROM (SELECT c.id, c.name,
                             (SELECT coalesce(sum(l.amount), 0)
                                FROM bills b JOIN bill_lines l ON l.bill_id = b.id
                               WHERE b.customer_id = c.id) AS billed,
                             (SELECT coalesce(sum(amount), 0) FROM payments WHERE customer_id = c.id) AS paid
                      FROM customers c) t
                WHERE billed - paid > 0
                ORDER BY billed - paid DESC LIMIT {MAX_ROWS}"""
        ).fetchall()


@tool
def list_bills(
    customer_id: int | None = None,
    date_from: dt.date | None = None,
    date_to: dt.date | None = None,
    max_rows: int = 20,
) -> list[dict]:
    """Bills, newest first, optionally for one customer and/or between two dates (inclusive).
    Each has its number (shown to people as B-<id>), date, customer, number of lines and total.
    Use get_bill for a bill's lines."""
    with read_only() as conn:
        return conn.execute(
            """SELECT b.id, b.date::text AS date, b.customer_id, c.name AS customer, b.note,
                      count(l.*) AS line_count, coalesce(sum(l.amount), 0)::text AS total
               FROM bills b
               JOIN customers c ON c.id = b.customer_id
               LEFT JOIN bill_lines l ON l.bill_id = b.id
               WHERE (%(customer_id)s::int IS NULL OR b.customer_id = %(customer_id)s)
                 AND (%(date_from)s::date IS NULL OR b.date >= %(date_from)s)
                 AND (%(date_to)s::date IS NULL OR b.date <= %(date_to)s)
               GROUP BY b.id, c.name
               ORDER BY b.date DESC, b.id DESC
               LIMIT %(limit)s""",
            {"customer_id": customer_id, "date_from": date_from, "date_to": date_to, "limit": limit(max_rows)},
        ).fetchall()


@tool
def get_bill(bill_id: int) -> dict:
    """One bill with its lines in order: product, volume, unit price, discount (percent, taken off the
    unit price x volume) and line amount, plus the bill total."""
    with read_only() as conn:
        bill = conn.execute(
            """SELECT b.id, b.date::text AS date, b.customer_id, c.name AS customer, b.note
               FROM bills b JOIN customers c ON c.id = b.customer_id WHERE b.id = %s""",
            (bill_id,),
        ).fetchone()
        if not bill:
            return {"error": f"no bill B-{bill_id}"}
        lines = conn.execute(
            """SELECT p.id AS product_id, p.sku, p.name_th, p.unit, l.volume::text AS volume,
                      l.unit_price::text AS unit_price,
                      trim_scale(l.discount)::text AS discount, l.amount::text AS amount
               FROM bill_lines l JOIN products p ON p.id = l.product_id
               WHERE l.bill_id = %s ORDER BY l.position""",
            (bill_id,),
        ).fetchall()
        total = conn.execute(
            "SELECT coalesce(sum(amount), 0)::text AS t FROM bill_lines WHERE bill_id = %s",
            (bill_id,),
        ).fetchone()["t"]
        return {**bill, "lines": lines, "total": total}


@tool
def customer_prices(customer_id: int, product_id: int | None = None) -> list[dict]:
    """A customer's current price for each product they have bought: the unit price on their latest bill
    for it (prices are not stored anywhere else), and the discount percent on that line.
    Give product_id for one product only."""
    with read_only() as conn:
        return conn.execute(
            f"""SELECT DISTINCT ON (l.product_id)
                       l.product_id, p.sku, p.name_th, p.unit, l.unit_price::text AS unit_price,
                       trim_scale(l.discount)::text AS discount,
                       b.id AS bill_id, b.date::text AS date
                FROM bills b
                JOIN bill_lines l ON l.bill_id = b.id
                JOIN products p ON p.id = l.product_id
                WHERE b.customer_id = %(customer_id)s
                  AND (%(product_id)s::int IS NULL OR l.product_id = %(product_id)s)
                ORDER BY l.product_id, b.date DESC, b.id DESC, l.position DESC
                LIMIT {MAX_ROWS}""",
            {"customer_id": customer_id, "product_id": product_id},
        ).fetchall()


@tool
def price_history(customer_id: int, product_id: int, max_rows: int = 20) -> list[dict]:
    """Every time this customer bought this product, newest first: bill, date, volume, unit price and discount (percent).
    The first row is the current price."""
    with read_only() as conn:
        return conn.execute(
            """SELECT b.id AS bill_id, b.date::text AS date, l.volume::text AS volume, l.unit_price::text AS unit_price,
                      trim_scale(l.discount)::text AS discount
               FROM bill_lines l JOIN bills b ON b.id = l.bill_id
               WHERE l.product_id = %s AND b.customer_id = %s
               ORDER BY b.date DESC, b.id DESC, l.position
               LIMIT %s""",
            (product_id, customer_id, limit(max_rows)),
        ).fetchall()


@tool
def list_payments(
    customer_id: int | None = None,
    date_from: dt.date | None = None,
    date_to: dt.date | None = None,
    max_rows: int = 20,
) -> list[dict]:
    """Payments received, newest first, optionally for one customer and/or between two dates (inclusive).
    type is cash (เงินสด), transfer (โอน) or cheque (เช็ค)."""
    with read_only() as conn:
        return conn.execute(
            """SELECT p.id, p.date::text AS date, p.customer_id, c.name AS customer, p.type::text AS type,
                      p.amount::text AS amount, p.note
               FROM payments p JOIN customers c ON c.id = p.customer_id
               WHERE (%(customer_id)s::int IS NULL OR p.customer_id = %(customer_id)s)
                 AND (%(date_from)s::date IS NULL OR p.date >= %(date_from)s)
                 AND (%(date_to)s::date IS NULL OR p.date <= %(date_to)s)
               ORDER BY p.date DESC, p.id DESC
               LIMIT %(limit)s""",
            {"customer_id": customer_id, "date_from": date_from, "date_to": date_to, "limit": limit(max_rows)},
        ).fetchall()


@tool
def sales_summary(
    group_by: Literal["product", "customer", "month"],
    date_from: dt.date | None = None,
    date_to: dt.date | None = None,
    customer_id: int | None = None,
    product_id: int | None = None,
    max_rows: int = 20,
) -> list[dict]:
    """Sales totals from bills, biggest first (by month: newest month first), between two dates (inclusive),
    optionally for one customer and/or one product. group_by "product" also gives the volume sold."""
    group = {
        "product": ("p.id AS product_id, p.sku, p.name_th, p.unit, sum(l.volume)::text AS volume", "p.id",
                    "sum(l.amount) DESC"),
        "customer": ("c.id AS customer_id, c.name AS customer", "c.id", "sum(l.amount) DESC"),
        "month": ("to_char(b.date, 'YYYY-MM') AS month", "to_char(b.date, 'YYYY-MM')", "1 DESC"),
    }[group_by]
    columns, group_key, order = group  # fixed text from the table above, never from the model
    with read_only() as conn:
        return conn.execute(
            f"""SELECT {columns}, count(DISTINCT b.id) AS bills,
                       sum(l.amount)::text AS total
                FROM bills b
                JOIN bill_lines l ON l.bill_id = b.id
                JOIN products p ON p.id = l.product_id
                JOIN customers c ON c.id = b.customer_id
                WHERE (%(date_from)s::date IS NULL OR b.date >= %(date_from)s)
                  AND (%(date_to)s::date IS NULL OR b.date <= %(date_to)s)
                  AND (%(customer_id)s::int IS NULL OR b.customer_id = %(customer_id)s)
                  AND (%(product_id)s::int IS NULL OR l.product_id = %(product_id)s)
                GROUP BY {group_key}
                ORDER BY {order}
                LIMIT %(limit)s""",
            {"date_from": date_from, "date_to": date_to, "customer_id": customer_id,
             "product_id": product_id, "limit": limit(max_rows)},
        ).fetchall()


TOOLS = [
    find_customers,
    find_products,
    customer_balance,
    customers_who_owe,
    list_bills,
    get_bill,
    customer_prices,
    price_history,
    list_payments,
    sales_summary,
]
