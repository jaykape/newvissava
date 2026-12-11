import { useState } from "react";
import type { New, Party } from "../types";
import type { Side } from "../sides";
import { api } from "../api";
import { useApi } from "../hooks/useApi";
import AsyncView from "../components/AsyncView";
import ReportDialog from "../components/ReportDialog";
import { errText, splitList } from "../utils";

// The form keeps aliases as typed text: "a, b, c".
type Form = { name: string; aliases: string };
const emptyForm: Form = { name: "", aliases: "" };
const toBody = (f: Form): New<Party> => ({ name: f.name.trim(), aliases: splitList(f.aliases) });

// Customers or suppliers (by side): names and nicknames.
export default function Parties({ side, isActive }: { side: Side; isActive: boolean }) {
  const parties = useApi<Party[]>(side.parties, isActive);
  const [adding, setAdding] = useState<Form>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Form>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [reportFor, setReportFor] = useState<Party | null>(null); // the party whose report popup is open

  // Runs a change, then reloads the list. Returns false if the server refused.
  async function run(change: () => Promise<unknown>) {
    setError(null);
    try {
      await change();
      parties.reload();
      return true;
    } catch (e) {
      setError(errText(e));
      return false;
    }
  }

  async function add() {
    if (await run(() => api(side.parties, "POST", toBody(adding)))) setAdding(emptyForm);
  }

  function startEdit(c: Party) {
    setEditingId(c.id);
    setEditing({ name: c.name, aliases: c.aliases.join(", ") });
  }

  async function saveEdit() {
    if (await run(() => api(`${side.parties}/${editingId}`, "PUT", toBody(editing)))) setEditingId(null);
  }

  async function remove(c: Party) {
    if (confirm(`ลบ${side.party} ${c.name}?`)) await run(() => api(`${side.parties}/${c.id}`, "DELETE"));
  }

  return (
    <div className="page">
      <h1>{side.party}</h1>

      <div className="card form">
        <input value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} placeholder={`ชื่อ${side.party}`} />
        <input
          className="grow"
          value={adding.aliases}
          onChange={(e) => setAdding({ ...adding, aliases: e.target.value })}
          placeholder="ชื่อเล่น คั่นด้วย , (ไม่บังคับ)"
        />
        <button className="primary" onClick={add}>เพิ่ม{side.party}</button>
      </div>
      {error && <div className="message error">{error}</div>}

      <AsyncView state={parties}>
        {(list) => (
          <table>
            <thead>
              <tr>
                <th>ชื่อ</th>
                <th>ชื่อเล่น</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((c) =>
                editingId === c.id ? (
                  <tr key={c.id}>
                    <td><input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></td>
                    <td><input value={editing.aliases} onChange={(e) => setEditing({ ...editing, aliases: e.target.value })} /></td>
                    <td className="row-actions">
                      <button className="primary" onClick={saveEdit}>บันทึก</button>
                      <button onClick={() => setEditingId(null)}>ยกเลิก</button>
                    </td>
                  </tr>
                ) : (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td className="muted">{c.aliases.join(", ") || "-"}</td>
                    <td className="row-actions">
                      {/* The monthly report PDF, from the backend (customers only, like the bill PDF) */}
                      {side.pdf && <button onClick={() => setReportFor(c)}>รายงาน</button>}
                      <button onClick={() => startEdit(c)}>แก้ไข</button>
                      <button className="danger" onClick={() => remove(c)}>ลบ</button>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        )}
      </AsyncView>

      {reportFor && <ReportDialog side={side} party={reportFor} onClose={() => setReportFor(null)} />}
    </div>
  );
}
