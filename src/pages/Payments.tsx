import { useState } from "react";
import type { Balance, New, Party, Payment, PaymentType } from "../types";
import type { Side } from "../sides";
import { api } from "../api";
import { useApi } from "../hooks/useApi";
import AsyncView from "../components/AsyncView";
import PartySelect from "../components/PartySelect";
import { baht, dateLabel, errText, today } from "../utils";
import ThaiDateInput from "../components/ThaiDateInput";

const typeLabel: Record<PaymentType, string> = { cash: "เงินสด", transfer: "โอน", cheque: "เช็ค" };

type Form = { type: PaymentType; date: string; amount: string; note: string };
const newForm = (): Form => ({ type: "transfer", date: today(), amount: "", note: "" });

// Pick a party (or supplier), then see and change their payments and balance.
export default function Payments({ side, isActive }: { side: Side; isActive: boolean }) {
  const parties = useApi<Party[]>(side.parties, isActive);
  const [party, setParty] = useState<Party | null>(null);
  const payments = useApi<Payment[]>(party ? `${side.parties}/${party.id}/payments` : null, isActive);
  const balance = useApi<Balance>(party ? `${side.parties}/${party.id}/balance` : null, isActive);

  const [adding, setAdding] = useState<Form>(newForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Form>(newForm);
  const [error, setError] = useState<string | null>(null);
  const idPrefix = `payments${side.parties.replace("/", "-")}`; // keeps input ids unique: both sides are on the page

  // Runs a change, then reloads the list and the balance. Returns false if the server refused.
  async function run(change: () => Promise<unknown>) {
    setError(null);
    try {
      await change();
      payments.reload();
      balance.reload();
      return true;
    } catch (e) {
      setError(errText(e));
      return false;
    }
  }

  const body = (f: Form): New<Payment> => ({ ...f, party_id: party!.id, amount: f.amount.trim() });

  async function add() {
    if (await run(() => api(side.payments, "POST", body(adding)))) setAdding(newForm());
  }

  async function saveEdit() {
    if (await run(() => api(`${side.payments}/${editingId}`, "PUT", body(editing)))) setEditingId(null);
  }

  async function remove(p: Payment) {
    if (confirm(`ลบ${side.paymentsTitle} ${p.amount} บาท?`)) await run(() => api(`${side.payments}/${p.id}`, "DELETE"));
  }

  // The same inputs serve the add form and the edit row.
  function inputs(form: Form, set: (f: Form) => void) {
    return (
      <>
        <ThaiDateInput value={form.date} onChange={(date) => set({ ...form, date })} />
        <select value={form.type} onChange={(e) => set({ ...form, type: e.target.value as PaymentType })}>
          {Object.entries(typeLabel).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <input className="short num" inputMode="decimal" value={form.amount} onChange={(e) => set({ ...form, amount: e.target.value })} placeholder="จำนวนเงิน" />
        <input className="grow" value={form.note} onChange={(e) => set({ ...form, note: e.target.value })} placeholder="หมายเหตุ" />
      </>
    );
  }

  return (
    <div className="page">
      <h1>{side.paymentsTitle}</h1>

      <div className="field">
        <label htmlFor={`${idPrefix}-party`}>{side.party}</label>
        <AsyncView state={parties}>
          {(list) => (
            <PartySelect
              id={`${idPrefix}-party`}
              parties={list}
              word={side.party}
              onChange={(c) => {
                setParty(c);
                setEditingId(null);
              }}
            />
          )}
        </AsyncView>
      </div>

      {!party && <div className="muted pad">เลือก{side.party}เพื่อดู{side.paymentsTitle}</div>}

      {party && (
        <>
          <AsyncView state={balance}>
            {(b) => (
              <div className="stats">
                <div><span className="muted">{side.billedLabel}</span><strong>{baht(Number(b.billed))}</strong></div>
                <div><span className="muted">{side.paidLabel}</span><strong>{baht(Number(b.paid))}</strong></div>
                <div><span className="muted">{side.owedLabel}</span><strong className={Number(b.balance) > 0 ? "owe" : ""}>{baht(Number(b.balance))}</strong></div>
              </div>
            )}
          </AsyncView>

          <div className="card">
            <div className="form">
              {inputs(adding, setAdding)}
              <button className="primary" onClick={add}>เพิ่ม</button>
            </div>
            {error && <div className="message error">{error}</div>}

            <AsyncView state={payments}>
              {(list) =>
                list.length === 0 ? (
                  <div className="muted pad">ยังไม่มี{side.paymentsTitle}</div>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>วันที่</th>
                        <th>ประเภท</th>
                        <th className="num">จำนวนเงิน</th>
                        <th>หมายเหตุ</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((p) =>
                        editingId === p.id ? (
                          <tr key={p.id}>
                            <td colSpan={4}><div className="form">{inputs(editing, setEditing)}</div></td>
                            <td className="row-actions">
                              <button className="primary" onClick={saveEdit}>บันทึก</button>
                              <button onClick={() => setEditingId(null)}>ยกเลิก</button>
                            </td>
                          </tr>
                        ) : (
                          <tr key={p.id}>
                            <td>{dateLabel(p.date)}</td>
                            <td>{typeLabel[p.type]}</td>
                            <td className="num">{baht(Number(p.amount))}</td>
                            <td className="muted">{p.note || "-"}</td>
                            <td className="row-actions">
                              <button
                                onClick={() => {
                                  setEditingId(p.id);
                                  setEditing({ type: p.type, date: p.date, amount: p.amount, note: p.note });
                                }}
                              >
                                แก้ไข
                              </button>
                              <button className="danger" onClick={() => remove(p)}>ลบ</button>
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                )
              }
            </AsyncView>
          </div>
        </>
      )}
    </div>
  );
}
