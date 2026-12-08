import { useState } from "react";
import type { New, Product } from "../types";
import { api } from "../api";
import { useApi } from "../hooks/useApi";
import AsyncView from "../components/AsyncView";
import ProductName from "../components/ProductName";
import { errText, matchesAll, productSearchText, searchTokens } from "../utils";

const emptyForm: New<Product> = { sku: "", name_th: "", unit: "เส้น", aliases: "" };

export default function Products({ isActive }: { isActive: boolean }) {
  const products = useApi<Product[]>("/products", isActive);
  const [adding, setAdding] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editing, setEditing] = useState(emptyForm);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Runs a change, then reloads the list. Returns false if the server refused.
  async function run(change: () => Promise<unknown>) {
    setError(null);
    try {
      await change();
      products.reload();
      return true;
    } catch (e) {
      setError(errText(e));
      return false;
    }
  }

  async function add() {
    if (await run(() => api("/products", "POST", adding))) setAdding(emptyForm);
  }

  function startEdit(p: Product) {
    setEditingId(p.id);
    setEditing({ sku: p.sku, name_th: p.name_th, unit: p.unit, aliases: p.aliases });
  }

  async function saveEdit() {
    if (await run(() => api(`/products/${editingId}`, "PUT", editing))) setEditingId(null);
  }

  async function remove(p: Product) {
    if (confirm(`ลบสินค้า ${p.name_th}?`)) await run(() => api(`/products/${p.id}`, "DELETE"));
  }

  return (
    <div className="page">
      <h1>สินค้า</h1>

      <div className="card form">
        <input value={adding.sku} onChange={(e) => setAdding({ ...adding, sku: e.target.value })} placeholder="รหัส เช่น AL-L-4H-MF" />
        <input className="grow" value={adding.name_th} onChange={(e) => setAdding({ ...adding, name_th: e.target.value })} placeholder="ชื่อสินค้า" />
        <input className="short" value={adding.unit} onChange={(e) => setAdding({ ...adding, unit: e.target.value })} placeholder="หน่วย" />
        <input value={adding.aliases} onChange={(e) => setAdding({ ...adding, aliases: e.target.value })} placeholder="ชื่ออื่น (ใช้ค้นหา)" />
        <button className="primary" onClick={add}>เพิ่มสินค้า</button>
      </div>
      {error && <div className="message error">{error}</div>}

      <input className="filter" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="กรองตามชื่อ รหัส หรือชื่ออื่น" />

      <AsyncView state={products}>
        {(list) => {
          const tokens = searchTokens(filter);
          const shown = list.filter((p) => matchesAll(productSearchText(p), tokens));
          return (
            <table>
              <thead>
                <tr>
                  <th>รหัส</th>
                  <th>ชื่อ</th>
                  <th>หน่วย</th>
                  <th>ชื่ออื่น</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((p) =>
                  editingId === p.id ? (
                    <tr key={p.id}>
                      <td><input value={editing.sku} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} /></td>
                      <td><input value={editing.name_th} onChange={(e) => setEditing({ ...editing, name_th: e.target.value })} /></td>
                      <td><input className="short" value={editing.unit} onChange={(e) => setEditing({ ...editing, unit: e.target.value })} /></td>
                      <td><input value={editing.aliases} onChange={(e) => setEditing({ ...editing, aliases: e.target.value })} placeholder="ชื่ออื่น" /></td>
                      <td className="row-actions">
                        <button className="primary" onClick={saveEdit}>บันทึก</button>
                        <button onClick={() => setEditingId(null)}>ยกเลิก</button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={p.id}>
                      <td className="muted">{p.sku}</td>
                      <td><ProductName name={p.name_th} /></td>
                      <td>{p.unit}</td>
                      <td className="muted">{p.aliases}</td>
                      <td className="row-actions">
                        <button onClick={() => startEdit(p)}>แก้ไข</button>
                        <button className="danger" onClick={() => remove(p)}>ลบ</button>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          );
        }}
      </AsyncView>
    </div>
  );
}
