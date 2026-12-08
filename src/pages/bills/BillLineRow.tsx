import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { BillLine, Product } from "../../types";
import ProductName from "../../components/ProductName";
import { baht, lineTotal } from "../../utils";

type Props = {
  id: number; // stable while editing, so the row keeps its identity as it moves
  line: BillLine;
  product: Product | undefined;
  onChange: (change: Partial<BillLine>) => void;
  onRemove: () => void;
};

// One editable line of a bill. Drag the handle (or focus it and press Space, then arrow keys) to move the line.
export default function BillLineRow({ id, line, product, onChange, onRemove }: Props) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  return (
    <tr
      ref={setNodeRef}
      className={isDragging ? "dragging" : undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <td className="drag-cell">
        <button
          type="button"
          className="icon drag-handle"
          ref={setActivatorNodeRef}
          aria-label="ลากเพื่อย้ายรายการ"
          title="ลากเพื่อย้ายรายการ"
          {...attributes}
          {...listeners}
        >
          <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true">
            {[3, 8, 13].map((y) => [2, 8].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" fill="currentColor" />))}
          </svg>
        </button>
      </td>
      <td>
        {product && <ProductName name={product.name_th} />} <span className="muted">({product?.unit})</span>
      </td>
      <td className="num">
        <input className="short num" inputMode="decimal" value={line.volume} onChange={(e) => onChange({ volume: e.target.value })} />
      </td>
      <td className="num">
        <input
          className="short num"
          inputMode="decimal"
          value={line.unit_price}
          placeholder="ไม่มีราคา"
          onChange={(e) => onChange({ unit_price: e.target.value })}
        />
      </td>
      <td className="num">
        <span className="percent">
          <input className="tiny num" inputMode="decimal" value={line.discount} onChange={(e) => onChange({ discount: e.target.value })} />
          %
        </span>
      </td>
      <td className="num">{baht(lineTotal(line))}</td>
      <td className="row-actions">
        <button className="icon" aria-label="ลบรายการ" onClick={onRemove}>✕</button>
      </td>
    </tr>
  );
}
