import { useState } from "react";
import type { Party, PricePoint, Product } from "../types";
import type { Side } from "../sides";
import { useApi } from "../hooks/useApi";
import AsyncView from "../components/AsyncView";
import PartySelect from "../components/PartySelect";
import ProductName from "../components/ProductName";
import ProductSelect from "../components/ProductSelect";
import { dateLabel } from "../utils";

// Pick a party (or supplier), then a product, then see the prices on their past bills.
// Read-only: prices are not stored, they come from the bills (the newest one is the current price).
export default function Prices({ side, isActive }: { side: Side; isActive: boolean }) {
  const parties = useApi<Party[]>(side.parties, isActive);
  const products = useApi<Product[]>("/products", isActive);
  const [party, setParty] = useState<Party | null>(null);
  const idPrefix = `prices${side.parties.replace("/", "-")}`; // keeps input ids unique: both sides are on the page
  const [product, setProduct] = useState<Product | null>(null);
  const history = useApi<PricePoint[]>(
    party && product ? `${side.parties}/${party.id}/products/${product.id}/prices` : null,
    isActive,
  );

  return (
    <div className="page">
      <h1>{side.pricesTitle}</h1>

      <div className="row">
        <div className="field grow">
          <label htmlFor={`${idPrefix}-party`}>{side.party}</label>
          <AsyncView state={parties}>
            {(list) => <PartySelect id={`${idPrefix}-party`} parties={list} word={side.party} onChange={setParty} />}
          </AsyncView>
        </div>
        <div className="field grow">
          <label htmlFor={`${idPrefix}-product`}>สินค้า</label>
          <AsyncView state={products}>
            {(list) => (
              <ProductSelect
                id={`${idPrefix}-product`}
                products={list}
                onPick={setProduct}
                onTextChange={() => setProduct(null)}
              />
            )}
          </AsyncView>
        </div>
      </div>

      {!(party && product) && <div className="muted pad">เลือก{side.party}และสินค้าเพื่อดูราคา</div>}

      {party && product && (
        <div className="card">
          <div className="card-title">
            {party.name} · <ProductName name={product.name_th} /> <span className="muted">(ต่อ{product.unit})</span>
          </div>
          <div className="muted">ราคามาจาก{side.bill}ที่ผ่านมา เปลี่ยนราคาได้ใน{side.bill}</div>

          <AsyncView state={history}>
            {(list) =>
              list.length === 0 ? (
                <div className="muted pad">ยังไม่มีสินค้านี้ใน{side.bill}ของ{side.party}นี้</div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>วันที่</th>
                      <th>{side.bill}</th>
                      <th className="num">จำนวน</th>
                      <th className="num">ราคา</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((p, i) => (
                      <tr key={`${p.bill_id}-${i}`}>
                        <td>
                          {dateLabel(p.date)}
                          {i === 0 && <span className="badge">ล่าสุด</span>}
                        </td>
                        <td>{side.idPrefix}{p.bill_id}</td>
                        <td className="num">{p.volume}</td>
                        <td className="num">{p.unit_price}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            }
          </AsyncView>
        </div>
      )}
    </div>
  );
}
