import { useState } from "react";
import type { Customer, New } from "../types";
import { api } from "../api";
import { useApi } from "../hooks/useApi";
import AsyncView from "../components/AsyncView";
import { errText, splitList } from "../utils";

// The form keeps aliases as typed text: "a, b, c".
type Form = { name: string; aliases: string };
const emptyForm: Form = { name: "", aliases: "" };
const toBody = (f: Form): New<Customer> => ({ name: f.name.trim(), aliases: splitList(f.aliases) });

export default function Customers({ isActive }: { isActive: boolean }) {
  const customers = useApi<Customer[]>("/customers", isActive);
  const [adding, setAdding] = useState<Form>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Form>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  // Runs a change, then reloads the list. Returns false if the server refused.
  async function run(change: () => Promise<unknown>) {
    setError(null);
    try {
      await change();
      customers.reload();
      return true;
    } catch (e) {
      setError(errText(e));
      return false;
    }
  }

  async function add() {
    if (await run(() => api("/customers", "POST", toBody(adding)))) setAdding(emptyForm);
  }

  function startEdit(c: Customer) {
    setEditingId(c.id);
    setEditing({ name: c.name, aliases: c.aliases.join(", ") });
  }

  async function saveEdit() {
    if (await run(() => api(`/customers/${editingId}`, "PUT", toBody(editing)))) setEditingId(null);
  }

  async function remove(c: Customer) {
    if (confirm(`ลบลูกค้า ${c.name}?`)) await run(() => api(`/customers/${c.id}`, "DELETE"));
  }

  return (
    <div className="page">
      <h1>ลูกค้า</h1>

      <div className="card form">
        <input value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} placeholder="ชื่อลูกค้า" />
        <input
          className="grow"
          value={adding.aliases}
          onChange={(e) => setAdding({ ...adding, aliases: e.target.value })}
          placeholder="ชื่อเล่น คั่นด้วย , (ไม่บังคับ)"
        />
        <button className="primary" onClick={add}>เพิ่มลูกค้า</button>
      </div>
      {error && <div className="message error">{error}</div>}

      <AsyncView state={customers}>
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
    </div>
  );
}
