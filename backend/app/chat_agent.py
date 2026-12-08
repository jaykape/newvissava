"""The chat assistant: a LangChain agent on an OpenAI model, with the read-only tools in chat_tools.py.

The instructions it gets are in app/prompt.py.

Settings, from backend/.env or the environment:
  OPENAI_API_KEY  required
  OPENAI_MODEL    optional, default DEFAULT_MODEL
"""
import datetime as dt
import logging
import os

from langchain.agents import create_agent
from langchain_core.messages import AIMessage, HumanMessage
from langchain_openai import ChatOpenAI

from .chat_tools import TOOLS
from .prompt import SHOP_NOTES, SYSTEM_PROMPT

DEFAULT_MODEL = "gpt-5.4-mini"
log = logging.getLogger(__name__)
HISTORY = 20  # earlier messages of the chat sent along with the new one

class ChatUnavailable(Exception):
    """The assistant cannot answer: no API key, or the model call failed. The message is Thai, for the user."""


def thai_date(d: dt.date) -> str:
    return f"{d.day:02d}/{d.month:02d}/{d.year + 543}"


def instructions(today: dt.date) -> str:
    """app/prompt.py's text with today's date. Plain joining, so the text may hold any characters."""
    parts = [SYSTEM_PROMPT.strip(), f"Today is {today.isoformat()} ({thai_date(today)} in the Thai calendar)."]
    if SHOP_NOTES.strip():
        parts.append("Notes from the shop owner:\n" + SHOP_NOTES.strip())
    return "\n\n".join(parts)


def reply(history: list[dict], message: str) -> str:
    """history: the chat's earlier messages [{role: "user"|"assistant", text}], oldest first."""
    if not os.environ.get("OPENAI_API_KEY"):
        raise ChatUnavailable("ยังไม่ได้ตั้งค่า OPENAI_API_KEY ใน backend/.env")
    agent = create_agent(
        model=ChatOpenAI(model=os.environ.get("OPENAI_MODEL", DEFAULT_MODEL)),
        tools=TOOLS,
        system_prompt=instructions(dt.date.today()),
    )
    messages = [
        HumanMessage(m["text"]) if m["role"] == "user" else AIMessage(m["text"]) for m in history[-HISTORY:]
    ]
    messages.append(HumanMessage(message))
    try:
        result = agent.invoke({"messages": messages}, {"recursion_limit": 25})
    except Exception as e:  # network, quota, bad key, too many tool rounds...
        log.exception("chat model call failed")  # the details go to the server log only (they can echo the key)
        raise ChatUnavailable(f"ผู้ช่วยตอบไม่ได้ตอนนี้ ({type(e).__name__}) ลองใหม่อีกครั้ง") from e
    answer = result["messages"][-1].content
    if isinstance(answer, list):  # some models return content blocks
        answer = "".join(part.get("text", "") for part in answer if isinstance(part, dict))
    return answer.strip() or "(ไม่มีคำตอบ)"
