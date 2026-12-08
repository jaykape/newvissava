"""Chats with the assistant (app/chat_agent.py). The model call can take several seconds, so the
create and send routes do not hold a transaction while it runs: read the history, ask the model,
then save the user's message and the answer together. If the model fails, nothing is saved.
"""
from fastapi import APIRouter, Depends, HTTPException, Response
from psycopg import Connection

from ..chat_agent import ChatUnavailable, reply
from ..db import get_conn, pool
from ..errors import bad_request, not_found
from ..schemas import Chat, ChatRename, ChatSummary, MessageIn

router = APIRouter(prefix="/chats", tags=["chats"])


def ask(history: list[dict], text: str) -> str:
    try:
        return reply(history, text)
    except ChatUnavailable as e:
        raise HTTPException(status_code=502, detail=str(e)) from None


def clean(body: MessageIn) -> str:
    text = body.message.strip()
    if not text:
        raise bad_request("ต้องพิมพ์ข้อความ")
    return text


def add_exchange(conn: Connection, chat_id: int, text: str, answer: str) -> None:
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO chat_messages (chat_id, role, text) VALUES (%s, %s, %s)",
            [(chat_id, "user", text), (chat_id, "assistant", answer)],
        )


def fetch_chat(conn: Connection, chat_id: int) -> dict:
    chat = conn.execute("SELECT id, title, updated_at FROM chats WHERE id = %s", (chat_id,)).fetchone()
    if not chat:
        raise not_found("แชท")
    messages = conn.execute(
        "SELECT role::text AS role, text FROM chat_messages WHERE chat_id = %s ORDER BY id", (chat_id,)
    ).fetchall()
    return {**chat, "updated_at": chat["updated_at"].isoformat(), "messages": messages}


@router.get("", response_model=list[ChatSummary])
def list_chats(conn: Connection = Depends(get_conn)):
    rows = conn.execute("SELECT id, title, updated_at FROM chats ORDER BY updated_at DESC, id DESC").fetchall()
    return [{**r, "updated_at": r["updated_at"].isoformat()} for r in rows]


@router.get("/{chat_id}", response_model=Chat)
def get_chat(chat_id: int, conn: Connection = Depends(get_conn)):
    return fetch_chat(conn, chat_id)


@router.post("", response_model=Chat, status_code=201)
def create_chat(body: MessageIn):
    """The first message creates the chat."""
    text = clean(body)
    answer = ask([], text)
    with pool.connection() as conn, conn.transaction():
        chat_id = conn.execute("INSERT INTO chats (title) VALUES (%s) RETURNING id", (text[:40],)).fetchone()["id"]
        add_exchange(conn, chat_id, text, answer)
        return fetch_chat(conn, chat_id)


@router.post("/{chat_id}/messages", response_model=Chat)
def send_message(chat_id: int, body: MessageIn):
    text = clean(body)
    with pool.connection() as conn, conn.transaction():
        history = fetch_chat(conn, chat_id)["messages"]  # 404 if there is no such chat
    answer = ask(history, text)
    with pool.connection() as conn, conn.transaction():
        if not conn.execute("UPDATE chats SET updated_at = now() WHERE id = %s RETURNING id", (chat_id,)).fetchone():
            raise not_found("แชท")  # deleted while the model was answering
        add_exchange(conn, chat_id, text, answer)
        return fetch_chat(conn, chat_id)


@router.put("/{chat_id}", response_model=ChatSummary)
def rename_chat(chat_id: int, body: ChatRename, conn: Connection = Depends(get_conn)):
    """Changes only the title; the chat keeps its place in the list (updated_at is not touched)."""
    title = " ".join(body.title.split())
    if not title:
        raise bad_request("ต้องใส่ชื่อแชท")
    row = conn.execute(
        "UPDATE chats SET title = %s WHERE id = %s RETURNING id, title, updated_at", (title[:100], chat_id)
    ).fetchone()
    if not row:
        raise not_found("แชท")
    return {**row, "updated_at": row["updated_at"].isoformat()}


@router.delete("/{chat_id}", status_code=204)
def delete_chat(chat_id: int, conn: Connection = Depends(get_conn)):
    """Deletes the chat and its messages (chat_messages cascade)."""
    if not conn.execute("DELETE FROM chats WHERE id = %s RETURNING id", (chat_id,)).fetchone():
        raise not_found("แชท")
    return Response(status_code=204)
