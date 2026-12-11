import type { Bill, New, Party, Product } from "../../types";
import type { Side } from "../../sides";
import BillEditor from "./BillEditor";
import ProductName from "../../components/ProductName";
import { baht, billTotal, lineTotal, shortDateLabel } from "../../utils";

type Props = {
  side: Side;
  bill: Bill;
  parties: Party[];
  products: Product[];
  bills: Bill[]; // all of this side's bills, for the editor's old bill number check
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
  const { side, bill, parties, products, open, editing, justSaved } = props;
  const partyName = parties.find((c) => c.id === bill.party_id)?.name ?? "?";
  const number = `${side.idPrefix}${bill.id}`;
  const product = (id: number) => products.find((p) => p.id === id);

  return (
    <div id={`${side.bills.slice(1)}-${bill.id}`} className={`bill ${open ? "open" : ""} ${justSaved ? "just-saved" : ""}`}>
      <button className="bill-head" onClick={props.onToggle} aria-expanded={open}>
        <span className="chevron">{open ? "▾" : "▸"}</span>
        <span className="bill-no">{number}</span>
        <span className="grow">{partyName}</span>
        {/* Minimum-width, right-aligned cells so the columns line up; old id is kept even when empty */}
        <span className="muted bill-head-old-id">{bill.old_id}</span>
        <span className="muted bill-head-date">{shortDateLabel(bill.date)}</span>
        <span className="muted bill-head-items">{bill.lines.length} รายการ</span>
        <strong className="bill-total">฿{baht(billTotal(bill))}</strong>
      </button>

      {open && editing && (
        <BillEditor
          side={side}
          parties={parties}
          products={products}
          bills={props.bills}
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
            <button className="danger" onClick={props.onRemove}>ลบ{side.bill}</button>
            {/* The backend builds the PDF (ใบส่งสินค้าชั่วคราว); not available with dummy data */}
            {side.pdf && (
              <a className="button" href={`/api${side.bills}/${bill.id}/pdf`} download={`${number}.pdf`}>
                ดาวน์โหลด PDF
              </a>
            )}
            <button onClick={props.onEdit}>แก้ไข</button>
          </div>
        </div>
      )}
    </div>
  );
}
