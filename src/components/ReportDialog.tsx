import { useEffect, useRef, useState } from "react";
import type { Party } from "../types";
import type { Side } from "../sides";
import { errText, today } from "../utils";

const BE = 543;

// A month as the form holds it: month 1–12 and the Buddhist year as typed ("2569" or "69").
type MonthForm = { month: number; year: string };

// "2569" or "69" -> 2026 (Western); null if it is not a year.
function westernYear(text: string): number | null {
  const t = text.trim();
  if (!/^\d{2}$|^\d{4}$/.test(t)) return null;
  return (t.length === 2 ? 2500 + Number(t) : Number(t)) - BE;
}

// The last 12 months up to this one.
function defaults(): { start: MonthForm; end: MonthForm } {
  const [y, m] = today().split("-").map(Number);
  const startY = m === 12 ? y : y - 1;
  const startM = m === 12 ? 1 : m + 1;
  return { start: { month: startM, year: String(startY + BE) }, end: { month: m, year: String(y + BE) } };
}

function MonthField({ label, value, onChange }: { label: string; value: MonthForm; onChange: (v: MonthForm) => void }) {
  return (
    <>
      <span className="muted">{label}</span>
      <select value={value.month} onChange={(e) => onChange({ ...value, month: Number(e.target.value) })} aria-label={`${label} เดือน`}>
        {Array.from({ length: 12 }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            เดือน {i + 1}
          </option>
        ))}
      </select>
      <input
        className="year num"
        inputMode="numeric"
        value={value.year}
        onChange={(e) => onChange({ ...value, year: e.target.value })}
        placeholder="ปี พ.ศ."
        aria-label={`${label} ปี พ.ศ.`}
      />
    </>
  );
}

// Asks for a month range, then downloads the party's report PDF from the backend: one row per product,
// one column per month, the volume bought (GET {parties}/:id/report?start=YYYY-MM&end=YYYY-MM).
// Not available with dummy data.
export default function ReportDialog({ side, party, onClose }: { side: Side; party: Party; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [range, setRange] = useState(defaults);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function download() {
    setError(null);
    const startY = westernYear(range.start.year);
    const endY = westernYear(range.end.year);
    if (startY === null || endY === null) {
      setError("ใส่ปี พ.ศ. เช่น 2569 หรือ 69");
      return;
    }
    const iso = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;
    const short = (y: number, m: number) => `${m}-${String(y + BE).slice(-2)}`;
    setBusy(true);
    try {
      const query = `start=${iso(startY, range.start.month)}&end=${iso(endY, range.end.month)}`;
      const res = await fetch(`/api${side.parties}/${party.id}/report?${query}`);
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(typeof data?.detail === "string" ? data.detail : `HTTP ${res.status}`);
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `รายงาน ${party.name} ${short(startY, range.start.month)} ถึง ${short(endY, range.end.month)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      dialog.current?.close();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className="popup" onClose={onClose}>
      <div className="card-title">รายงานสินค้าที่ซื้อ · {party.name}</div>
      <div className="month-fields">
        <MonthField label="ตั้งแต่" value={range.start} onChange={(start) => setRange({ ...range, start })} />
        <MonthField label="ถึง" value={range.end} onChange={(end) => setRange({ ...range, end })} />
      </div>
      {error && <div className="message error">{error}</div>}
      <div className="actions">
        <button onClick={() => dialog.current?.close()}>ยกเลิก</button>
        <button className="primary" onClick={download} disabled={busy}>
          {busy ? "กำลังสร้าง…" : "ดาวน์โหลด PDF"}
        </button>
      </div>
    </dialog>
  );
}
