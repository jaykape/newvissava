"""Request and response shapes, matching the frontend's src/types.ts.
Money, prices and volumes are decimal strings; dates are "YYYY-MM-DD"; months "YYYY-MM".
A "party" is a customer or a supplier, and a "bill" is a bill to a customer or a purchase (นำเข้า)
from a supplier: both sides use the same shapes (app/sides.py).
"""
import datetime as dt
from typing import Literal

from pydantic import BaseModel

PaymentType = Literal["cash", "transfer", "cheque"]


class PartyIn(BaseModel):
    name: str
    aliases: list[str] = []


class Party(PartyIn):
    id: int


class ProductIn(BaseModel):
    sku: str
    name_th: str
    unit: str = ""
    aliases: str = ""  # other names in one string, searched by "contains"
    printed_name: str = ""  # ชื่อในบิล: printed on PDFs instead of name_th; "" = name_th
    stock_count: str = ""  # the last stock count; "" with no stock_date: never counted
    stock_date: dt.date | None = None  # the count is what was on hand at the end of this day


class SkuSuggestionIn(BaseModel):
    name_th: str
    unit: str = ""


class SkuSuggestion(BaseModel):
    sku: str  # one AI-guessed SKU, not taken by any product


class Product(BaseModel):
    id: int
    sku: str
    name_th: str
    unit: str
    aliases: str
    printed_name: str  # "" = PDFs print name_th
    stock_count: str | None
    stock_date: str | None
    remaining: str | None  # stock_count + purchased - sold after stock_date; None if never counted


class PricePoint(BaseModel):
    """What a party was charged (or charged the shop) for a product on one bill. Prices come only from bills."""
    bill_id: int
    date: str
    product_id: int
    volume: str
    unit_price: str


class BillLine(BaseModel):
    product_id: int
    volume: str
    unit_price: str  # before the discount
    discount: str = "0"  # percent, e.g. "5" or "2.5"


class BillIn(BaseModel):
    party_id: int
    date: dt.date
    note: str = ""
    old_id: str | None = None  # number on the old paper bill, digits and slashes: "091/2453"
    lines: list[BillLine]


class Bill(BaseModel):
    id: int
    party_id: int
    date: str
    note: str
    old_id: str | None
    lines: list[BillLine]


class PaymentIn(BaseModel):
    party_id: int
    type: PaymentType
    date: dt.date
    amount: str
    note: str = ""


class Payment(BaseModel):
    id: int
    party_id: int
    type: PaymentType
    date: str
    amount: str
    note: str


class Balance(BaseModel):
    billed: str  # the sum of the party's bills (for a supplier: their purchases)
    paid: str
    balance: str


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    text: str


class ChatSummary(BaseModel):
    id: int
    title: str
    updated_at: str


class Chat(ChatSummary):
    messages: list[ChatMessage]


class MessageIn(BaseModel):
    message: str


class ChatRename(BaseModel):
    title: str
