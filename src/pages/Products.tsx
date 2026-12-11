import { Fragment, useState } from "react";
import type { Product, ProductIn, SkuSuggestion, SkuSuggestionIn } from "../types";
import { api } from "../api";
import { useApi } from "../hooks/useApi";
import AsyncView from "../components/AsyncView";
import ProductName from "../components/ProductName";
import ThaiDateInput from "../components/ThaiDateInput";
import { dateLabel, errText, matchesAll, productSearchText, searchTokens, today } from "../utils";

const emptyForm: ProductIn = { sku: "", name_th: "", unit: "เส้น", aliases: "", printed_name: "", stock_count: "", stock_date: null };

// Remaining stock: the last count plus incoming (นำเข้า) minus billed since its date, worked out by the
// backend. "-" for a product never counted; red below zero (the count may just be out of date).
function Remaining({ p }: { p: Product }) {
  if (p.remaining === null) return <span className="muted">-</span>;
  return <span className={Number(p.remaining) < 0 ? "owe" : ""}>{p.remaining}</span>;
}

export default function Products({ isActive }: { isActive: boolean }) {
  const products = useApi<Product[]>("/products", isActive);
  const [adding, setAdding] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editing, setEditing] = useState(emptyForm);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);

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

  // Asks the backend's AI for one SKU from the name typed so far (styled like the existing ones, never taken).
  async function suggestSku() {
    setError(null);
    setSuggesting(true);
    try {
      const body: SkuSuggestionIn = { name_th: adding.name_th, unit: adding.unit };
      const { sku } = await api<SkuSuggestion>("/products/suggest-sku", "POST", body);
      setAdding((a) => ({ ...a, sku }));
    } catch (e) {
      setError(errText(e));
    } finally {
      setSuggesting(false);
    }
  }

  function startEdit(p: Product) {
    setEditingId(p.id);
    setEditing({ sku: p.sku, name_th: p.name_th, unit: p.unit, aliases: p.aliases, printed_name: p.printed_name, stock_count: p.stock_count ?? "", stock_date: p.stock_date });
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
        <span className="input-with-button">
          <input value={adding.sku} onChange={(e) => setAdding({ ...adding, sku: e.target.value })} placeholder="รหัส เช่น AL-L-4H-MF" />
          <button
            type="button"
            onClick={suggestSku}
            disabled={suggesting || !adding.name_th.trim()}
            title={adding.name_th.trim() ? "ให้ AI สร้างรหัสจากชื่อสินค้า" : "ใส่ชื่อสินค้าก่อน"}
          >
            {suggesting ? "…" : "✨ AI"}
          </button>
        </span>
        <input className="grow" value={adding.name_th} onChange={(e) => setAdding({ ...adding, name_th: e.target.value })} placeholder="ชื่อสินค้า" />
        <input className="short" value={adding.unit} onChange={(e) => setAdding({ ...adding, unit: e.target.value })} placeholder="หน่วย" />
        <input value={adding.aliases} onChange={(e) => setAdding({ ...adding, aliases: e.target.value })} placeholder="ชื่ออื่น (ใช้ค้นหา)" />
        <input value={adding.printed_name} onChange={(e) => setAdding({ ...adding, printed_name: e.target.value })} placeholder="ชื่อในบิล (ไม่บังคับ)" />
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
                  <th className="num">คงเหลือ</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((p) =>
                  editingId === p.id ? (
                    // Two rows, so the edit fits the page: the names and buttons, then ชื่อในบิล and the stock count.
                    <Fragment key={p.id}>
                      <tr className="edit-top">
                        <td><input value={editing.sku} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} /></td>
                        <td><input value={editing.name_th} onChange={(e) => setEditing({ ...editing, name_th: e.target.value })} /></td>
                        <td><input className="short" value={editing.unit} onChange={(e) => setEditing({ ...editing, unit: e.target.value })} /></td>
                        <td><input value={editing.aliases} onChange={(e) => setEditing({ ...editing, aliases: e.target.value })} placeholder="ชื่ออื่น" /></td>
                        <td className="num"><Remaining p={p} /></td>
                        <td className="row-actions">
                          <button className="primary" onClick={saveEdit}>บันทึก</button>
                          <button onClick={() => setEditingId(null)}>ยกเลิก</button>
                        </td>
                      </tr>
                      <tr>
                        <td />
                        <td>
                          <input
                            className="wide"
                            value={editing.printed_name}
                            onChange={(e) => setEditing({ ...editing, printed_name: e.target.value })}
                            placeholder="ชื่อในบิล (ไม่บังคับ)"
                            title="ชื่อที่พิมพ์ใน PDF แทนชื่อสินค้า เว้นว่างเพื่อใช้ชื่อสินค้า"
                          />
                        </td>
                        <td colSpan={4}>
                          {/* The last count: overwriting it starts the remaining figure again from the new count. */}
                          <div className="stock-edit">
                            <span className="muted">คงเหลือ</span>
                            <input
                              className="tiny num"
                              inputMode="decimal"
                              value={editing.stock_count}
                              placeholder="-"
                              onChange={(e) => {
                                const stock_count = e.target.value;
                                // A count typed with no date yet is taken as counted today.
                                setEditing({ ...editing, stock_count, stock_date: editing.stock_date ?? (stock_count.trim() ? today() : null) });
                              }}
                            />
                            <span className="muted">ณ วันที่</span>
                            <ThaiDateInput value={editing.stock_date ?? ""} onChange={(d) => setEditing({ ...editing, stock_date: d || null })} optional />
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  ) : (
                    <tr key={p.id}>
                      <td className="muted">{p.sku}</td>
                      <td>
                        <ProductName name={p.name_th} />
                        {p.printed_name && <div className="muted small">ในบิล: {p.printed_name}</div>}
                      </td>
                      <td>{p.unit}</td>
                      <td className="muted">{p.aliases}</td>
                      <td className="num" title={p.stock_date ? `นับได้ ${p.stock_count} ณ วันที่ ${dateLabel(p.stock_date)}` : "ยังไม่ได้นับสต็อก"}>
                        <Remaining p={p} />
                      </td>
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
