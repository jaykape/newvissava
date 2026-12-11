import { useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Bill, BillLine, New, Party, PricePoint, Product } from "../../types";
import type { Side } from "../../sides";
import { useApi } from "../../hooks/useApi";
import PartySelect from "../../components/PartySelect";
import ProductSelect from "../../components/ProductSelect";
import ThaiDateInput from "../../components/ThaiDateInput";
import { baht, billTotal, dateLabel, today } from "../../utils";
import BillLineRow from "./BillLineRow";

// A line while editing, with an id of its own for dragging (array positions change as lines move).
// Ids are unique within the editor's own lines: a new line gets one more than the largest. (Not a module-level
// counter: hot reload re-runs the module and restarts it while the open editor keeps its lines, so a new line
// would share an id with an old one, and typing in or dragging one would change both.)
type Row = BillLine & { id: number };
const nextId = (rows: Row[]) => Math.max(0, ...rows.map((r) => r.id)) + 1;

type Props = {
  side: Side;
  parties: Party[];
  products: Product[];
  bills: Bill[]; // this side's saved bills, to warn when an old bill number is already used
  initial: Bill | null; // null: a new bill
  onSave: (bill: New<Bill>) => Promise<boolean>; // false: the server refused, keep editing
  onCancel: () => void;
};

// Form for a new bill, or for editing one. Saving sends the whole bill at once.
export default function BillEditor({ side, parties, products, bills, initial, onSave, onCancel }: Props) {
  const [partyId, setPartyId] = useState<number | null>(initial?.party_id ?? null);
  const [date, setDate] = useState(initial?.date ?? today());
  const [note, setNote] = useState(initial?.note ?? "");
  const [oldId, setOldId] = useState(initial?.old_id ?? "");
  const [lines, setLines] = useState<Row[]>(() => (initial?.lines ?? []).map((line, i) => ({ ...line, id: i + 1 })));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // This party's last price for each product, on bills up to this bill's date,
  // to fill in the price when a product is added.
  const prices = useApi<PricePoint[]>(partyId ? `${side.parties}/${partyId}/prices?date=${date}` : null, true);

  const idPrefix = `${side.bills.slice(1)}-${initial?.id ?? "new"}`; // keeps input ids unique on the page
  const startName = parties.find((c) => c.id === initial?.party_id)?.name;

  // Another saved bill with the same old paper bill number (the backend refuses to save a second one).
  const oldIdOwner = oldId.trim() ? bills.find((b) => b.old_id === oldId.trim() && b.id !== initial?.id) : undefined;

  function addLine(product: Product) {
    const price = prices.data?.find((p) => p.product_id === product.id)?.unit_price;
    setLines([...lines, { product_id: product.id, volume: "1", unit_price: price ?? "", discount: "0", id: nextId(lines) }]);
  }

  function changeLine(id: number, change: Partial<BillLine>) {
    setLines(lines.map((l) => (l.id === id ? { ...l, ...change } : l)));
  }

  // Lines move by their drag handle: a pointer drag of a few pixels, or Space then the arrow keys.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function moveLine({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = lines.findIndex((l) => l.id === active.id);
    const to = lines.findIndex((l) => l.id === over.id);
    setLines(arrayMove(lines, from, to));
  }

  async function save() {
    if (!partyId) {
      setProblem(`เลือก${side.party}ก่อน`);
      return;
    }
    if (oldIdOwner) {
      setProblem(`เลขที่บิลเก่า ${oldIdOwner.old_id} มีอยู่แล้วในระบบ`);
      return;
    }
    setProblem(null);
    setSaving(true);
    const saved = await onSave({ party_id: partyId, date, note, old_id: oldId.trim() || null, lines: lines.map(({ id: _, ...line }) => line) });
    if (!saved) setSaving(false); // on success the editor closes, so no need to reset
  }

  return (
    <div className="editor">
      <div className="row">
        <div className="field grow">
          <label htmlFor={`${idPrefix}-party`}>{side.party}</label>
          <PartySelect
            id={`${idPrefix}-party`}
            parties={parties}
            word={side.party}
            defaultText={startName}
            onChange={(c) => setPartyId(c?.id ?? null)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-date`}>วันที่</label>
          <ThaiDateInput id={`${idPrefix}-date`} value={date} onChange={setDate} />
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-old-id`}>เลขที่บิลเก่า</label>
          <input
            id={`${idPrefix}-old-id`}
            aria-invalid={oldIdOwner ? true : undefined}
            value={oldId}
            onChange={(e) => setOldId(e.target.value.replace(/[^0-9/]/g, ""))}
            inputMode="numeric"
            placeholder="ไม่บังคับ เช่น 091/2453"
            aria-describedby={oldIdOwner ? `${idPrefix}-old-id-taken` : undefined}
          />
        </div>
      </div>
      {oldIdOwner && (
        <div id={`${idPrefix}-old-id-taken`} className="message error">
          เลขที่บิลเก่า {oldIdOwner.old_id} มีอยู่แล้วในระบบ ({side.bill} {side.idPrefix}{oldIdOwner.id} · {dateLabel(oldIdOwner.date)})
        </div>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis, restrictToParentElement]} onDragEnd={moveLine}>
        <table>
          <thead>
            <tr>
              <th />
              <th>สินค้า</th>
              <th className="num">จำนวน</th>
              <th className="num">ราคาต่อหน่วย</th>
              <th className="num">ส่วนลด</th>
              <th className="num">รวม</th>
              <th />
            </tr>
          </thead>
          <SortableContext items={lines} strategy={verticalListSortingStrategy}>
            <tbody>
              {lines.map((line) => (
                <BillLineRow
                  key={line.id}
                  id={line.id}
                  line={line}
                  product={products.find((p) => p.id === line.product_id)}
                  onChange={(change) => changeLine(line.id, change)}
                  onRemove={() => setLines(lines.filter((l) => l.id !== line.id))}
                />
              ))}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>

      <div className="add-line">
        <ProductSelect id={`${idPrefix}-product`} products={products} onPick={addLine} clearOnPick placeholder="เพิ่มสินค้า (ชื่อหรือรหัส)" />
      </div>

      <div className="total">
        <span>รวมทั้งสิ้น</span>
        <strong>฿{baht(billTotal({ lines }))}</strong>
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-note`}>หมายเหตุ</label>
        <textarea id={`${idPrefix}-note`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="ข้อความเพิ่มเติม (ไม่พิมพ์ลงใน PDF)" />
      </div>

      {problem && <div className="message error">{problem}</div>}
      <div className="actions">
        <button onClick={onCancel} disabled={saving}>ยกเลิก</button>
        <button className="primary" onClick={save} disabled={saving}>
          {saving ? "กำลังบันทึก..." : `บันทึก${side.bill}`}
        </button>
      </div>
    </div>
  );
}
