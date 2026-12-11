"""Suggests a SKU for a new product: one plain model call (no tools) given the product's name and the
existing products, so the new code follows the shop's own naming. Uses the same OpenAI settings as
chat_agent.py. The caller makes sure the answer does not collide with an existing SKU.
"""
import logging
import os
import re

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

log = logging.getLogger(__name__)


class SkuUnavailable(Exception):
    """No SKU could be made: no API key, or the model call failed. The message is Thai, for the user."""


INSTRUCTIONS = """You make product codes (SKUs) for a Thai hardware and aluminium shop.
You get the shop's existing products as "SKU<TAB>name" lines, then the name of a new product.
Study how the existing SKUs encode the names (product type, shape, size, colour, finish, pack size...)
and write the SKU this shop would most likely give the new product, in the same style: same
separators, same letter case, same abbreviations for the same words.
The SKU must not be one of the existing SKUs. Use no spaces.
Reply with the SKU only: one line, no quotes, no explanation, no alternatives."""


def suggest(name: str, unit: str, existing: list[dict]) -> str:
    """existing: [{sku, name_th}]. Returns the model's SKU, cleaned to one token (may still collide)."""
    from .chat_agent import DEFAULT_MODEL  # here, not at the top: chat_agent imports routers.products (via chat_tools)

    if not os.environ.get("OPENAI_API_KEY"):
        raise SkuUnavailable("ยังไม่ได้ตั้งค่า OPENAI_API_KEY ใน backend/.env")
    catalogue = "\n".join(f"{p['sku']}\t{p['name_th']}" for p in existing) or "(no products yet)"
    request = f"Existing products:\n{catalogue}\n\nNew product: {name}" + (f" (unit: {unit})" if unit else "")
    try:
        answer = ChatOpenAI(model=os.environ.get("OPENAI_MODEL", DEFAULT_MODEL)).invoke(
            [SystemMessage(INSTRUCTIONS), HumanMessage(request)]
        ).content
    except Exception as e:
        log.exception("sku model call failed")  # details to the server log only
        raise SkuUnavailable(f"สร้างรหัสไม่ได้ตอนนี้ ({type(e).__name__}) ลองใหม่อีกครั้ง") from e
    if isinstance(answer, list):  # some models return content blocks
        answer = "".join(part.get("text", "") for part in answer if isinstance(part, dict))
    lines = [line for line in answer.strip().splitlines() if line.strip()]
    sku = re.sub(r"\s+", "-", lines[0].strip().strip("`'\"").strip()) if lines else ""
    if not sku:
        raise SkuUnavailable("สร้างรหัสไม่ได้ตอนนี้ ลองใหม่อีกครั้ง")
    return sku


def unique(sku: str, taken: set[str]) -> str:
    """sku, or sku-2, sku-3... if it is taken already (compared ignoring case)."""
    taken = {t.casefold() for t in taken}
    candidate, n = sku, 2
    while candidate.casefold() in taken:
        candidate, n = f"{sku}-{n}", n + 1
    return candidate
