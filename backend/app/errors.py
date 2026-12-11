"""Errors the frontend shows as is: always {"detail": "<Thai message>"}."""
import re
from decimal import Decimal, InvalidOperation

from fastapi import HTTPException


def bad_request(message: str) -> HTTPException:
    return HTTPException(status_code=400, detail=message)


def not_found(what: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"ไม่พบ{what}")


def conflict(message: str) -> HTTPException:
    return HTTPException(status_code=409, detail=message)


# An amount with at most 2 decimals, e.g. "90", "90.5", "90.50", or ".5".
MONEY = re.compile(r"^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$")


def money(text: str, message: str) -> Decimal:
    """Parses a money string or raises 400 with `message`."""
    if not MONEY.fullmatch(text.strip()):
        raise bad_request(message)
    return Decimal(text.strip()).quantize(Decimal("0.01"))


# A percent from 0 to 100 with at most 2 decimals, e.g. "5", "2.5", "100".
PERCENT = re.compile(r"^(?:\d{1,3}(?:\.\d{1,2})?|\.\d{1,2})$")


def percent(text: str, message: str) -> Decimal:
    """Parses a percent ("5", "5%", or blank for 0) or raises 400 with `message`."""
    t = text.strip().removesuffix("%").strip()
    if t == "":
        return Decimal("0.00")
    if not PERCENT.fullmatch(t) or Decimal(t) > 100:
        raise bad_request(message)
    return Decimal(t).quantize(Decimal("0.01"))


def nonnegative_number(text: str, message: str) -> Decimal:
    try:
        value = Decimal(text.strip())
    except (InvalidOperation, AttributeError):
        raise bad_request(message) from None
    if not value.is_finite() or value < 0:
        raise bad_request(message)
    return value


def positive_number(text: str, message: str) -> Decimal:
    try:
        value = Decimal(text.strip())
    except (InvalidOperation, AttributeError):
        raise bad_request(message) from None
    if not value.is_finite() or value <= 0:
        raise bad_request(message)
    return value
