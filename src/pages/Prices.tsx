import { useState } from "react";
import type { Customer, PricePoint, Product } from "../types";
import { useApi } from "../hooks/useApi";
import AsyncView from "../components/AsyncView";
import CustomerSelect from "../components/CustomerSelect";
import ProductName from "../components/ProductName";
import ProductSelect from "../components/ProductSelect";
import { dateLabel } from "../utils";

// Pick a customer, then a product, then see what they were charged on past bills.
// Read-only: prices are not stored, they come from the bills (the newest one is the current price).
export default function Prices({ isActive }: { isActive: boolean }) {
  const customers = useApi<Customer[]>("/customers", isActive);
  const products = useApi<Product[]>("/products", isActive);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const history = useApi<PricePoint[]>(
    customer && product ? `/customers/${customer.id}/products/${product.id}/prices` : null,
    isActive,
  );

  return (
    <div className="page">
      <h1>ราคา</h1>

      <div className="row">
        <div className="field grow">
          <label htmlFor="prices-customer">ลูกค้า</label>
          <AsyncView state={customers}>
            {(list) => <CustomerSelect id="prices-customer" customers={list} onChange={setCustomer} />}
          </AsyncView>
        </div>
        <div className="field grow">
          <label htmlFor="prices-product">สินค้า</label>
          <AsyncView state={products}>
            {(list) => (
              <ProductSelect
                id="prices-product"
                products={list}
                onPick={setProduct}
                onTextChange={() => setProduct(null)}
              />
            )}
          </AsyncView>
        </div>
      </div>

      {!(customer && product) && <div className="muted pad">เลือกลูกค้าและสินค้าเพื่อดูราคา</div>}

      {customer && product && (
        <div className="card">
          <div className="card-title">
            {customer.name} · <ProductName name={product.name_th} /> <span className="muted">(ต่อ{product.unit})</span>
          </div>
          <div className="muted">ราคามาจากบิลที่ผ่านมา เปลี่ยนราคาได้ในบิล</div>

          <AsyncView state={history}>
            {(list) =>
              list.length === 0 ? (
                <div className="muted pad">ยังไม่เคยขายสินค้านี้ให้ลูกค้านี้</div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>วันที่</th>
                      <th>บิล</th>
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
                        <td>B-{p.bill_id}</td>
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
