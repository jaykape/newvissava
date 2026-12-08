import { useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Bill, BillLine, Customer, New, PricePoint, Product } from "../../types";
import { useApi } from "../../hooks/useApi";
import CustomerSelect from "../../components/CustomerSelect";
import ProductSelect from "../../components/ProductSelect";
import ThaiDateInput from "../../components/ThaiDateInput";
import { baht, billTotal, today } from "../../utils";
import BillLineRow from "./BillLineRow";

// A line while editing, with an id of its own for dragging (array positions change as lines move).
type Row = BillLine & { id: number };
let nextRowId = 1;
const toRow = (line: BillLine): Row => ({ ...line, id: nextRowId++ });

type Props = {
  customers: Customer[];
  products: Product[];
  initial: Bill | null; // null: a new bill
  onSave: (bill: New<Bill>) => Promise<boolean>; // false: the server refused, keep editing
  onCancel: () => void;
};

// Form for a new bill, or for editing one. Saving sends the whole bill at once.
export default function BillEditor({ customers, products, initial, onSave, onCancel }: Props) {
  const [customerId, setCustomerId] = useState<number | null>(initial?.customer_id ?? null);
  const [date, setDate] = useState(initial?.date ?? today());
  const [note, setNote] = useState(initial?.note ?? "");
  const [lines, setLines] = useState<Row[]>(() => (initial?.lines ?? []).map(toRow));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // What this customer last paid for each product, on bills up to this bill's date,
  // to fill in the price when a product is added.
  const prices = useApi<PricePoint[]>(customerId ? `/customers/${customerId}/prices?date=${date}` : null, true);

  const idPrefix = `bill-${initial?.id ?? "new"}`; // keeps input ids unique on the page
  const startName = customers.find((c) => c.id === initial?.customer_id)?.name;

  function addLine(product: Product) {
    const price = prices.data?.find((p) => p.product_id === product.id)?.unit_price;
    setLines([...lines, toRow({ product_id: product.id, volume: "1", unit_price: price ?? "", discount: "0" })]);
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
    if (!customerId) {
      setProblem("เลือกลูกค้าก่อน");
      return;
    }
    setProblem(null);
    setSaving(true);
    const saved = await onSave({ customer_id: customerId, date, note, lines: lines.map(({ id: _, ...line }) => line) });
    if (!saved) setSaving(false); // on success the editor closes, so no need to reset
  }

  return (
    <div className="editor">
      <div className="row">
        <div className="field grow">
          <label htmlFor={`${idPrefix}-customer`}>ลูกค้า</label>
          <CustomerSelect
            id={`${idPrefix}-customer`}
            customers={customers}
            defaultText={startName}
            onChange={(c) => setCustomerId(c?.id ?? null)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-date`}>วันที่</label>
          <ThaiDateInput id={`${idPrefix}-date`} value={date} onChange={setDate} />
        </div>
      </div>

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
          {saving ? "กำลังบันทึก..." : "บันทึกบิล"}
        </button>
      </div>
    </div>
  );
}
