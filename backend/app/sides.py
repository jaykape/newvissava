"""The two sides of the shop. Customers buy from it (bills); suppliers sell to it (purchases, นำเข้า).

Both sides work the same way, table for table, so one set of routers serves both (app/routers/parties.py,
bills.py, payments.py, prices.py), each built once per side. In the API a customer or supplier is a
"party" (party_id) and a bill or purchase is a "bill".

Every field below is a fixed name used in SQL text: never fill one from user input.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class Side:
    parties: str  # table and URL: customers
    party_id: str  # column naming the party in bills and payments: customer_id
    party_th: str  # ลูกค้า
    bills: str  # table and URL: bills
    lines: str  # table of bill lines: bill_lines
    bill_id: str  # column naming the bill in its lines: bill_id
    bill_th: str  # บิล
    id_prefix: str  # a bill's number is id_prefix + id: B-12 (as src/sides.ts)
    payments: str  # table: payments
    payments_url: str  # URL: payments
    payment_th: str  # การชำระเงิน
    pdf: bool  # bills can be downloaded as a PDF delivery note, and each party has a monthly report PDF


CUSTOMERS = Side(
    parties="customers", party_id="customer_id", party_th="ลูกค้า",
    bills="bills", lines="bill_lines", bill_id="bill_id", bill_th="บิล", id_prefix="B-",
    payments="payments", payments_url="payments", payment_th="การชำระเงิน",
    pdf=True,
)

SUPPLIERS = Side(
    parties="suppliers", party_id="supplier_id", party_th="ซัพพลายเออร์",
    bills="purchases", lines="purchase_lines", bill_id="purchase_id", bill_th="ใบนำเข้า", id_prefix="N-",
    payments="supplier_payments", payments_url="supplier-payments", payment_th="การจ่ายเงิน",
    pdf=False,
)

SIDES = (CUSTOMERS, SUPPLIERS)
