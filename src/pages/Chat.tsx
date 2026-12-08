import { useEffect, useRef, useState } from "react";
import type { Chat as ChatType, ChatSummary } from "../types";
import { api } from "../api";
import { useApi } from "../hooks/useApi";
import { errText } from "../utils";

// Chat list on the left, the open chat on the right.
// With no chat open, the first message sent creates a new chat.
export default function Chat({ isActive }: { isActive: boolean }) {
  const chats = useApi<ChatSummary[]>("/chats", isActive);
  const [chat, setChat] = useState<ChatType | null>(null);
  const [pending, setPending] = useState<string | null>(null); // sent, waiting for the reply
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const [menuId, setMenuId] = useState<number | null>(null); // the chat whose ⋯ menu is open
  const [renaming, setRenaming] = useState<{ id: number; title: string } | null>(null);

  // A click anywhere outside the open menu closes it.
  useEffect(() => {
    if (menuId === null) return;
    const close = (e: MouseEvent) => {
      if (!(e.target as Element).closest(".chat-menu, .chat-menu-button")) setMenuId(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuId]);

  // Scroll to the newest message whenever the conversation changes.
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [chat, pending]);

  async function open(id: number) {
    setError(null);
    try {
      setChat(await api<ChatType>(`/chats/${id}`));
    } catch (e) {
      setError(errText(e));
    }
  }

  function startRename(c: ChatSummary) {
    setMenuId(null);
    setRenaming({ id: c.id, title: c.title });
  }

  async function saveRename() {
    if (!renaming) return;
    const { id, title } = renaming;
    setRenaming(null);
    const old = chats.data?.find((c) => c.id === id)?.title;
    if (!title.trim() || title.trim() === old) return; // empty or unchanged: keep the old name
    setError(null);
    try {
      await api(`/chats/${id}`, "PUT", { title });
      chats.reload();
      if (chat?.id === id) setChat({ ...chat, title: title.trim() });
    } catch (e) {
      setError(errText(e));
    }
  }

  async function removeChat(c: ChatSummary) {
    setMenuId(null);
    if (!confirm(`ลบแชท "${c.title}"?`)) return;
    setError(null);
    try {
      await api(`/chats/${c.id}`, "DELETE");
      if (chat?.id === c.id) setChat(null);
      chats.reload();
    } catch (e) {
      setError(errText(e));
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text || pending) return;
    setDraft("");
    setPending(text);
    setError(null);
    try {
      const updated = chat
        ? await api<ChatType>(`/chats/${chat.id}/messages`, "POST", { message: text })
        : await api<ChatType>("/chats", "POST", { message: text });
      setChat(updated);
      chats.reload();
    } catch (e) {
      setError(errText(e));
      setDraft(text); // give the text back so it can be sent again
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="chat-layout">
      <aside className="chat-list">
        <button className="primary" onClick={() => setChat(null)}>+ แชทใหม่</button>
        {chats.data?.map((c) =>
          renaming?.id === c.id ? (
            <input
              key={c.id}
              className="chat-rename"
              autoFocus
              aria-label="ชื่อแชท"
              value={renaming.title}
              onChange={(e) => setRenaming({ id: c.id, title: e.target.value })}
              onFocus={(e) => e.target.select()}
              onBlur={saveRename}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Enter") e.currentTarget.blur(); // blur saves
                if (e.key === "Escape") setRenaming(null);
              }}
            />
          ) : (
            <div key={c.id} className={`chat-row ${chat?.id === c.id ? "active" : ""} ${menuId === c.id ? "menu-open" : ""}`}>
              <button className="chat-item" onClick={() => open(c.id)} title={c.title}>
                {c.title}
              </button>
              <button
                className="icon chat-menu-button"
                aria-label="ตัวเลือกแชท"
                aria-haspopup="menu"
                aria-expanded={menuId === c.id}
                onClick={() => setMenuId(menuId === c.id ? null : c.id)}
              >
                ⋯
              </button>
              {menuId === c.id && (
                <div className="chat-menu" role="menu">
                  <button role="menuitem" onClick={() => startRename(c)}>เปลี่ยนชื่อ</button>
                  <button role="menuitem" className="danger" onClick={() => removeChat(c)}>ลบ</button>
                </div>
              )}
            </div>
          ),
        )}
      </aside>

      <section className="chat-main">
        <div className="chat-messages">
          {!chat && !pending && <div className="chat-empty">ถามอะไรก็ได้ เช่น "ใครค้างบ้าง"</div>}
          {chat?.messages.map((m, i) => (
            <div key={i} className={`chat-message ${m.role}`}>{m.text}</div>
          ))}
          {pending && (
            <>
              <div className="chat-message user">{pending}</div>
              <div className="chat-message assistant muted">...</div>
            </>
          )}
          <div ref={bottom} />
        </div>

        {error && <div className="message error">{error}</div>}
        <div className="chat-input">
          <textarea
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends, Shift+Enter makes a new line, and nothing fires while a Thai IME is composing.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="พิมพ์ข้อความ"
          />
          <button className="primary" onClick={send} disabled={!!pending}>ส่ง</button>
        </div>
      </section>
    </div>
  );
}
