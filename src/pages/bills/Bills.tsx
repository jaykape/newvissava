import { useState } from "react";
import type { Bill, New, Party, Product } from "../../types";
import type { Side } from "../../sides";
import { api } from "../../api";
import { useApi } from "../../hooks/useApi";
import AsyncView from "../../components/AsyncView";
import PartySelect from "../../components/PartySelect";
import ThaiDateInput from "../../components/ThaiDateInput";
import { dateLabel, errText } from "../../utils";
import BillCard from "./BillCard";
import BillEditor from "./BillEditor";
import { useBillList } from "./useBillList";

// Bills to customers, or incoming batches from suppliers (by side): newest first, filterable by party
// and date (see useBillList).
// Each is a card (BillCard); a saved bill is opened, highlighted and brought into view.
export default function Bills({ side, isActive }: { side: Side; isActive: boolean }) {
  const bills = useApi<Bill[]>(side.bills, isActive);
  const parties = useApi<Party[]>(side.parties, isActive);
  const products = useApi<Product[]>("/products", isActive);
  const anchor = side.bills.slice(1); // "bills" or "purchases": keeps element ids unique
  const list = useBillList(bills.data, anchor);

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
    const result = await run(() => api<Bill>(side.bills, "POST", bill));
    if (result) {
      setCreating(false);
      show(result);
    }
    return result !== null;
  }

  async function update(id: number, bill: New<Bill>) {
    const result = await run(() => api<Bill>(`${side.bills}/${id}`, "PUT", bill));
    if (result) {
      setEditingId(null);
      show(result);
    }
    return result !== null;
  }

  async function remove(bill: Bill) {
    if (confirm(`ลบ${side.bill} ${side.idPrefix}${bill.id}?`)) await run(() => api(`${side.bills}/${bill.id}`, "DELETE"));
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>{side.billsTitle}</h1>
        {!creating && (
          <button className="primary" onClick={() => setCreating(true)}>{side.newBill}</button>
        )}
      </div>
      {error && <div className="message error">{error}</div>}
      {saved && (
        <div className="message success">
          บันทึก{side.bill} {side.idPrefix}{saved.id} แล้ว · วันที่ {dateLabel(saved.date)}
        </div>
      )}

      <AsyncView state={parties}>
        {(partyList) => (
          <AsyncView state={products}>
            {(productList) => (
              <>
                {creating && (
                  <div className="bill open">
                    <div className="bill-head">{side.bill}ใหม่</div>
                    <BillEditor
                      side={side}
                      parties={partyList}
                      products={productList}
                      bills={bills.data ?? []}
                      initial={null}
                      onSave={create}
                      onCancel={() => setCreating(false)}
                    />
                  </div>
                )}

                <div className="card bill-list" id={`${anchor}-list`}>
                  <div className="row bill-filters">
                    <div className="field grow">
                      <label htmlFor={`${anchor}-filter-party`}>{side.party}</label>
                      <PartySelect
                        key={list.partyBox}
                        id={`${anchor}-filter-party`}
                        parties={partyList}
                        word={side.party}
                        onChange={list.filterParty}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`${anchor}-filter-date`}>วันที่</label>
                      <ThaiDateInput id={`${anchor}-filter-date`} value={list.date} onChange={list.filterDate} optional />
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
                              ? list.filtering ? `ไม่พบ${side.bill}ที่ตรงกับตัวกรอง` : `ยังไม่มี${side.bill}`
                              : `${side.bill}ที่ ${list.from}–${list.to} จาก ${list.filtered.length} ใบ`}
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
                            side={side}
                            bill={bill}
                            parties={partyList}
                            products={productList}
                            bills={bills.data ?? []}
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
