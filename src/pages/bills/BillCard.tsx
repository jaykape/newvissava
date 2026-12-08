import type { Bill, Customer, New, Product } from "../../types";
import BillEditor from "./BillEditor";
import ProductName from "../../components/ProductName";
import { baht, billTotal, dateLabel, lineTotal } from "../../utils";

type Props = {
  bill: Bill;
  customers: Customer[];
  products: Product[];
  open: boolean; // lines shown
  editing: boolean; // the editor replaces the lines
  justSaved: boolean; // highlighted
  onToggle: () => void;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: (bill: New<Bill>) => Promise<boolean>;
  onRemove: () => void;
};

// One bill in the list: a row-like head; click it to show the lines, with edit and delete from there.
export default function BillCard(props: Props) {
  const { bill, customers, products, open, editing, justSaved } = props;
  const customerName = customers.find((c) => c.id === bill.customer_id)?.name ?? "?";
  const product = (id: number) => products.find((p) => p.id === id);

  return (
    <div id={`bill-${bill.id}`} className={`bill ${open ? "open" : ""} ${justSaved ? "just-saved" : ""}`}>
      <button className="bill-head" onClick={props.onToggle} aria-expanded={open}>
        <span className="chevron">{open ? "▾" : "▸"}</span>
        <span className="bill-no">B-{bill.id}</span>
        <span className="grow">{customerName}</span>
        <span className="muted">{dateLabel(bill.date)}</span>
        <span className="muted">{bill.lines.length} รายการ</span>
        <strong className="bill-total">฿{baht(billTotal(bill))}</strong>
      </button>

      {open && editing && (
        <BillEditor
          customers={customers}
          products={products}
          initial={bill}
          onSave={props.onSave}
          onCancel={props.onCancelEdit}
        />
      )}

      {open && !editing && (
        <div className="bill-body">
          <table>
            <thead>
              <tr>
                <th>สินค้า</th>
                <th className="num">จำนวน</th>
                <th className="num">ราคาต่อหน่วย</th>
                <th className="num">ส่วนลด</th>
                <th className="num">รวม</th>
              </tr>
            </thead>
            <tbody>
              {bill.lines.map((line, i) => (
                <tr key={i}>
                  <td><ProductName name={product(line.product_id)?.name_th ?? "?"} /></td>
                  <td className="num">
                    {line.volume} {product(line.product_id)?.unit}
                  </td>
                  <td className="num">{line.unit_price}</td>
                  <td className="num">{Number(line.discount) ? `${line.discount}%` : ""}</td>
                  <td className="num">{baht(lineTotal(line))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {bill.note && <div className="bill-note">หมายเหตุ: {bill.note}</div>}
          <div className="actions">
            <button className="danger" onClick={props.onRemove}>ลบบิล</button>
            {/* The backend builds the PDF (ใบส่งสินค้าชั่วคราว); not available with dummy data */}
            <a className="button" href={`/api/bills/${bill.id}/pdf`} download={`B-${bill.id}.pdf`}>
              ดาวน์โหลด PDF
            </a>
            <button onClick={props.onEdit}>แก้ไข</button>
          </div>
        </div>
      )}
    </div>
  );
}
