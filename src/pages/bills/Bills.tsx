import { useState } from "react";
import type { Bill, Customer, New, Product } from "../../types";
import { api } from "../../api";
import { useApi } from "../../hooks/useApi";
import AsyncView from "../../components/AsyncView";
import CustomerSelect from "../../components/CustomerSelect";
import ThaiDateInput from "../../components/ThaiDateInput";
import { dateLabel, errText } from "../../utils";
import BillCard from "./BillCard";
import BillEditor from "./BillEditor";
import { useBillList } from "./useBillList";

// The bills, newest first, filterable by customer and date (see useBillList).
// Each is a card (BillCard); a saved bill is opened, highlighted and brought into view.
export default function Bills({ isActive }: { isActive: boolean }) {
  const bills = useApi<Bill[]>("/bills", isActive);
  const customers = useApi<Customer[]>("/customers", isActive);
  const products = useApi<Product[]>("/products", isActive);
  const list = useBillList(bills.data);

  const [creating, setCreating] = useState(false);
  const [openIds, setOpenIds] = useState<number[]>([]); // expanded bills
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Bill | null>(null); // the bill just saved

  const toggle = (id: number) =>
    setOpenIds(openIds.includes(id) ? openIds.filter((x) => x !== id) : [...openIds, id]);

  // Runs a change, then reloads the bills. Returns what the server sent back, or null if it refused.
  async function run<T>(change: () => Promise<T>): Promise<T | null> {
    setError(null);
    setSaved(null);
    try {
      const result = await change();
      bills.reload();
      return result;
    } catch (e) {
      setError(errText(e));
      return null;
    }
  }

  function show(bill: Bill) {
    setSaved(bill);
    list.reveal(bill.id);
    setOpenIds((ids) => (ids.includes(bill.id) ? ids : [...ids, bill.id]));
  }

  async function create(bill: New<Bill>) {
    const result = await run(() => api<Bill>("/bills", "POST", bill));
    if (result) {
      setCreating(false);
      show(result);
    }
    return result !== null;
  }

  async function update(id: number, bill: New<Bill>) {
    const result = await run(() => api<Bill>(`/bills/${id}`, "PUT", bill));
    if (result) {
      setEditingId(null);
      show(result);
    }
    return result !== null;
  }

  async function remove(bill: Bill) {
    if (confirm(`ลบบิล B-${bill.id}?`)) await run(() => api(`/bills/${bill.id}`, "DELETE"));
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>บิล</h1>
        {!creating && (
          <button className="primary" onClick={() => setCreating(true)}>เปิดบิลใหม่</button>
        )}
      </div>
      {error && <div className="message error">{error}</div>}
      {saved && (
        <div className="message success">
          บันทึกบิล B-{saved.id} แล้ว · วันที่ {dateLabel(saved.date)}
        </div>
      )}

      <AsyncView state={customers}>
        {(customerList) => (
          <AsyncView state={products}>
            {(productList) => (
              <>
                {creating && (
                  <div className="bill open">
                    <div className="bill-head">บิลใหม่</div>
                    <BillEditor
                      customers={customerList}
                      products={productList}
                      initial={null}
                      onSave={create}
                      onCancel={() => setCreating(false)}
                    />
                  </div>
                )}

                <div className="card bill-list" id="bill-list">
                  <div className="row bill-filters">
                    <div className="field grow">
                      <label htmlFor="bills-filter-customer">ลูกค้า</label>
                      <CustomerSelect
                        key={list.customerBox}
                        id="bills-filter-customer"
                        customers={customerList}
                        onChange={list.filterCustomer}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="bills-filter-date">วันที่</label>
                      <ThaiDateInput id="bills-filter-date" value={list.date} onChange={list.filterDate} optional />
                    </div>
                    <button onClick={list.clearFilters} disabled={!list.filtering}>ล้างตัวกรอง</button>
                  </div>

                  <AsyncView state={bills}>
                    {() => (
                      <>
                        {/* The count, and the page buttons under the filters */}
                        <div className="bill-count">
                          <span className="muted">
                            {list.filtered.length === 0
                              ? list.filtering ? "ไม่พบบิลที่ตรงกับตัวกรอง" : "ยังไม่มีบิล"
                              : `บิลที่ ${list.from}–${list.to} จาก ${list.filtered.length} บิล`}
                          </span>
                          {list.pageCount > 1 && (
                            <div className="pager">
                              <button onClick={() => list.turnTo(list.shownPage - 1)} disabled={list.shownPage === 0}>‹ ก่อนหน้า</button>
                              <span>หน้า {list.shownPage + 1} / {list.pageCount}</span>
                              <button onClick={() => list.turnTo(list.shownPage + 1)} disabled={list.shownPage === list.pageCount - 1}>ถัดไป ›</button>
                            </div>
                          )}
</div>

                        {list.shown.map((bill) => (
                          <BillCard
                            key={bill.id}
                            bill={bill}
                            customers={customerList}
                            products={productList}
                            open={openIds.includes(bill.id) || editingId === bill.id}
                            editing={editingId === bill.id}
                            justSaved={saved?.id === bill.id}
                            onToggle={() => toggle(bill.id)}
                            onEdit={() => setEditingId(bill.id)}
                            onCancelEdit={() => setEditingId(null)}
                            onSave={(b) => update(bill.id, b)}
                            onRemove={() => remove(bill)}
                          />
                        ))}

                      </>
                    )}
                  </AsyncView>
                </div>
              </>
            )}
          </AsyncView>
        )}
      </AsyncView>
    </div>
  );
}
