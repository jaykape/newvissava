"""Request and response shapes, matching the frontend's src/types.ts.
Money, prices and volumes are decimal strings; dates are "YYYY-MM-DD"; months "YYYY-MM".
"""
import datetime as dt
from typing import Literal

from pydantic import BaseModel

PaymentType = Literal["cash", "transfer", "cheque"]


class CustomerIn(BaseModel):
    name: str
    aliases: list[str] = []


class Customer(CustomerIn):
    id: int


class ProductIn(BaseModel):
    sku: str
    name_th: str
    unit: str = ""
    aliases: str = ""  # other names in one string, searched by "contains"


class Product(ProductIn):
    id: int


class PricePoint(BaseModel):
    """What a customer was charged for a product on one bill. Prices come only from bills."""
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
    customer_id: int
    date: dt.date
    note: str = ""
    lines: list[BillLine]


class Bill(BaseModel):
    id: int
    customer_id: int
    date: str
    note: str
    lines: list[BillLine]


class PaymentIn(BaseModel):
    customer_id: int
    type: PaymentType
    date: dt.date
    amount: str
    note: str = ""


class Payment(BaseModel):
    id: int
    customer_id: int
    type: PaymentType
    date: str
    amount: str
    note: str


class Balance(BaseModel):
    billed: str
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
