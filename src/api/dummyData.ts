// A pretend backend that lives in memory. It resets when the page reloads.
// Each entry answers one "METHOD /path" and gets the request body and the ids in the path.
// Throwing an Error acts like the server rejecting the request; the message is shown as is.
// Customers and suppliers get the same handlers, once per side (src/sides.ts), as in the real backend.
import type { Bill, Chat, New, Party, Payment, PricePoint, Product, ProductIn } from "../types";
import { CUSTOMER_SIDE, SUPPLIER_SIDE, type Side } from "../sides";
import { billTotal } from "../utils";

let lastId = 100;
const nextId = () => ++lastId;

// Stored without `remaining`, which is worked out on every read (see withRemaining).
const products: Omit<Product, "remaining">[] = [
  { id: 1, sku: "AL-L-4H-WH", name_th: "L 4 หุน อบขาว", unit: "เส้น", aliases: "ฉากขาว", printed_name: "", stock_count: "50", stock_date: "2026-11-01" },
  { id: 2, sku: "ST-SQ-8H", name_th: "เหล็กกล่อง ⧄ 1 นิ้ว", unit: "เส้น", aliases: "", printed_name: "", stock_count: null, stock_date: null },
  { id: 3, sku: "AL-L-4H-MF", name_th: "L 4 หุน ไม่ชุบ", unit: "เส้น", aliases: "", printed_name: "", stock_count: null, stock_date: null },
];

// One side's records. Prices are not stored: they are read from the bills (see pricePoints below).
type SideData = { side: Side; parties: Party[]; bills: Bill[]; payments: Payment[] };

const customerData: SideData = {
  side: CUSTOMER_SIDE,
  parties: [
    { id: 1, name: "คุณสมชาย ใจดี", aliases: ["สมชาย", "ชาย"] },
    { id: 2, name: "ร้านพรชัย", aliases: ["พรชัย"] },
    { id: 3, name: "บจก. ไทยเหล็ก", aliases: ["ไทยเหล็ก"] },
  ],
  bills: [
    { id: 1, party_id: 1, date: "2026-10-25", note: "", old_id: null, lines: [{ product_id: 1, volume: "8", unit_price: "82.00", discount: "0" }] },
    {
      id: 2,
      party_id: 2,
      date: "2026-11-10",
      note: "ส่งหน้าร้าน",
      old_id: "091/2453",
      lines: [
        { product_id: 1, volume: "15", unit_price: "80.00", discount: "0" },
        { product_id: 3, volume: "5", unit_price: "68.00", discount: "0" },
      ],
    },
    { id: 3, party_id: 3, date: "2026-11-15", note: "", old_id: null, lines: [{ product_id: 2, volume: "30", unit_price: "29.00", discount: "0" }] },
    {
      id: 4,
      party_id: 1,
      date: "2026-11-28",
      note: "",
      old_id: null,
      lines: [
        { product_id: 1, volume: "10", unit_price: "85.00", discount: "0" },
        { product_id: 2, volume: "20", unit_price: "30.00", discount: "0" },
      ],
    },
  ],
  payments: [{ id: 1, party_id: 1, type: "transfer", date: "2026-11-30", amount: "1000.00", note: "" }],
};

const supplierData: SideData = {
  side: SUPPLIER_SIDE,
  parties: [{ id: 1, name: "บจก. อลูมิเนียมไทย", aliases: ["อลูไทย"] }],
  bills: [
    { id: 1, party_id: 1, date: "2026-11-20", note: "", old_id: null, lines: [{ product_id: 1, volume: "40", unit_price: "60.00", discount: "0" }] },
  ],
  payments: [],
};

const chats: Chat[] = [];

// ---- checks shared by create and update ----

const NUMBER = /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;

function find<T extends { id: number }>(list: T[], id: number, what: string) {
  const item = list.find((x) => x.id === id);
  if (!item) throw new Error(`ไม่พบ${what}`);
  return item;
}

function replace<T extends { id: number }>(list: T[], id: number, body: New<T>, what: string) {
  Object.assign(find(list, id, what), body);
  return find(list, id, what);
}

function remove<T extends { id: number }>(list: T[], id: number) {
  list.splice(list.findIndex((x) => x.id === id), 1);
  return null;
}

function checkProduct(p: ProductIn, id?: number) {
  if (!p.sku.trim() || !p.name_th.trim()) throw new Error("ต้องใส่รหัสและชื่อสินค้า");
  if (products.some((x) => x.sku === p.sku.trim() && x.id !== id)) throw new Error(`รหัส ${p.sku} มีอยู่แล้ว`);
  if (Boolean(p.stock_count.trim()) !== (p.stock_date !== null)) {
    throw new Error("ใส่จำนวนสต็อกที่นับได้พร้อมวันที่นับ (หรือเว้นว่างทั้งคู่)");
  }
  if (p.stock_count.trim() && !(Number(p.stock_count) >= 0)) throw new Error("จำนวนสต็อกไม่ถูกต้อง");
}

const productRecord = (p: ProductIn) => ({ ...p, stock_count: p.stock_count.trim() || null });

// The last count, plus incoming batches after its date, minus bills after it (as app/routers/products.py).
function withRemaining(p: Omit<Product, "remaining">): Product {
  if (p.stock_count === null || p.stock_date === null) return { ...p, remaining: null };
  const after = (d: SideData) =>
    d.bills
      .filter((b) => b.date > p.stock_date!)
      .flatMap((b) => b.lines)
      .filter((l) => l.product_id === p.id)
      .reduce((sum, l) => sum + Number(l.volume), 0);
  return { ...p, remaining: String(Number(p.stock_count) + after(supplierData) - after(customerData)) };
}

// Store money as "90.00", whatever was typed.
const money = (text: string) => Number(text).toFixed(2);

const byDateDesc = (a: { date: string; id: number }, b: { date: string; id: number }) =>
  b.date.localeCompare(a.date) || b.id - a.id;

// Bills, as GET /bills orders them (app/routers/bills.py): by date, then old bill number part by part
// ("091/2453" -> [91, 2453]; none counts as [0]), then id, newest first.
function oldIdDesc(a: Bill, b: Bill) {
  const parts = (bill: Bill) => (bill.old_id ? bill.old_id.split("/").map(Number) : [0]);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return y[i] - x[i];
  return y.length - x.length;
}
const billsDesc = (a: Bill, b: Bill) => b.date.localeCompare(a.date) || oldIdDesc(a, b) || b.id - a.id;

type Handler = (body: unknown, ids: number[], query: URLSearchParams) => unknown;

// The parties, prices, bills and payments handlers for one side.
function sideHandlers(d: SideData): Record<string, Handler> {
  const { side } = d;

  function checkParty(c: New<Party>, id?: number) {
    if (!c.name.trim()) throw new Error(`ต้องใส่ชื่อ${side.party}`);
    if (d.parties.some((x) => x.name === c.name.trim() && x.id !== id)) throw new Error(`มี${side.party}ชื่อนี้แล้ว`);
  }

  function checkBill(b: New<Bill>, id?: number) {
    find(d.parties, b.party_id, side.party);
    const oldId = b.old_id?.trim() || null;
    b.old_id = oldId;
    if (oldId && !/^[0-9]+(\/[0-9]+)*$/.test(oldId)) throw new Error("เลขที่บิลเก่าใส่ได้เฉพาะตัวเลขและ / เช่น 091/2453");
    const taken = oldId ? d.bills.find((x) => x.old_id === oldId && x.id !== id) : undefined;
    if (taken) throw new Error(`เลขที่บิลเก่า ${oldId} มีอยู่แล้วใน${side.bill} ${side.idPrefix}${taken.id}`);
    if (b.lines.length === 0) throw new Error(`ยังไม่มีสินค้าใน${side.bill}`);
    for (const l of b.lines) {
      const product = find(products, l.product_id, "สินค้า");
      if (!(Number(l.volume) > 0)) throw new Error(`จำนวนไม่ถูกต้อง: ${product.name_th}`);
      if (!NUMBER.test(l.unit_price)) throw new Error(`ราคาไม่ถูกต้อง: ${product.name_th}`);
      const discount = l.discount.trim().replace(/%$/, "").trim() || "0";
      if (!NUMBER.test(discount) || Number(discount) > 100) throw new Error(`ส่วนลดไม่ถูกต้อง (0–100%): ${product.name_th}`);
    }
  }

  function checkPayment(p: New<Payment>) {
    find(d.parties, p.party_id, side.party);
    if (!NUMBER.test(p.amount) || Number(p.amount) <= 0) throw new Error("จำนวนเงินไม่ถูกต้อง");
  }

  // Every line on this party's bills, newest first, optionally only on or before a date.
  function pricePoints(partyId: number, upTo?: string): PricePoint[] {
    return d.bills
      .filter((b) => b.party_id === partyId && (!upTo || b.date <= upTo))
      .sort(byDateDesc)
      .flatMap((b) => b.lines.map((l) => ({ bill_id: b.id, date: b.date, product_id: l.product_id, volume: l.volume, unit_price: l.unit_price })));
  }

  const P = side.parties;
  return {
    [`GET ${P}`]: () => d.parties,
    [`POST ${P}`]: (body) => {
      const c = body as New<Party>;
      checkParty(c);
      const party = { ...c, id: nextId() };
      d.parties.push(party);
      return party;
    },
    [`PUT ${P}/:id`]: (body, [id]) => {
      checkParty(body as New<Party>, id);
      return replace(d.parties, id, body as New<Party>, side.party);
    },
    [`DELETE ${P}/:id`]: (_body, [id]) => {
      if (d.bills.some((b) => b.party_id === id) || d.payments.some((p) => p.party_id === id)) {
        throw new Error(`ลบไม่ได้: ${side.party}นี้มี${side.bill}หรือ${side.paymentsTitle}แล้ว`);
      }
      return remove(d.parties, id);
    },
    [`GET ${P}/:id/balance`]: (_body, [id]) => {
      const billed = d.bills.filter((b) => b.party_id === id).reduce((s, b) => s + billTotal(b), 0);
      const paid = d.payments.filter((p) => p.party_id === id).reduce((s, p) => s + Number(p.amount), 0);
      return { billed: billed.toFixed(2), paid: paid.toFixed(2), balance: (billed - paid).toFixed(2) };
    },

    // Prices, read-only. Latest per product (the first one met, newest first), from bills on or before ?date=.
    [`GET ${P}/:id/prices`]: (_body, [partyId], query) => {
      const latest = new Map<number, PricePoint>();
      for (const p of pricePoints(partyId, query.get("date") ?? undefined)) {
        if (!latest.has(p.product_id)) latest.set(p.product_id, p);
      }
      return [...latest.values()];
    },
    [`GET ${P}/:id/products/:id/prices`]: (_body, [partyId, productId]) =>
      pricePoints(partyId).filter((p) => p.product_id === productId),

    [`GET ${side.bills}`]: () => [...d.bills].sort(billsDesc),
    [`POST ${side.bills}`]: (body) => {
      const b = body as New<Bill>;
      checkBill(b);
      const bill = { ...b, id: nextId() };
      d.bills.push(bill);
      return bill;
    },
    [`PUT ${side.bills}/:id`]: (body, [id]) => {
      checkBill(body as New<Bill>, id);
      return replace(d.bills, id, body as New<Bill>, side.bill);
    },
    [`DELETE ${side.bills}/:id`]: (_body, [id]) => remove(d.bills, id),

    [`GET ${P}/:id/payments`]: (_body, [partyId]) =>
      d.payments.filter((p) => p.party_id === partyId).sort(byDateDesc),
    [`POST ${side.payments}`]: (body) => {
      const p = body as New<Payment>;
      checkPayment(p);
      const payment = { ...p, amount: money(p.amount), id: nextId() };
      d.payments.push(payment);
      return payment;
    },
    [`PUT ${side.payments}/:id`]: (body, [id]) => {
      const p = body as New<Payment>;
      checkPayment(p);
      return replace(d.payments, id, { ...p, amount: money(p.amount) }, side.paymentsTitle);
    },
    [`DELETE ${side.payments}/:id`]: (_body, [id]) => remove(d.payments, id),
  };
}

function reply(message: string) {
  if (message.includes("ค้าง")) {
    const balance = sideHandlers(customerData)["GET /customers/:id/balance"];
    const lines = customerData.parties
      .map((c) => ({ name: c.name, ...(balance(null, [c.id], new URLSearchParams()) as { balance: string }) }))
      .filter((c) => Number(c.balance) > 0)
      .map((c) => `${c.name}: ค้าง ${c.balance} บาท`);
    return lines.length ? lines.join("\n") : "ไม่มีลูกค้าค้างชำระ";
  }
  return `(ทดสอบ) ได้รับข้อความ: ${message}\nลองถามว่า "ใครค้างบ้าง"`;
}

export const dummy: Record<string, Handler> = {
  ...sideHandlers(customerData),
  ...sideHandlers(supplierData),

  // ---- Products ----
  "GET /products": () => products.map(withRemaining),
  "POST /products": (body) => {
    const p = body as ProductIn;
    checkProduct(p);
    const product = { ...productRecord(p), id: nextId() };
    products.push(product);
    return withRemaining(product);
  },
  "PUT /products/:id": (body, [id]) => {
    const p = body as ProductIn;
    checkProduct(p, id);
    return withRemaining(replace(products, id, productRecord(p), "สินค้า"));
  },
  "POST /products/suggest-sku": (body) => {
    const { name_th } = body as { name_th: string };
    if (!name_th.trim()) throw new Error("ใส่ชื่อสินค้าก่อน แล้วค่อยสร้างรหัส");
    let sku = "NEW-" + (products.length + 1);
    for (let n = 2; products.some((p) => p.sku === sku); n++) sku = `NEW-${products.length + 1}-${n}`;
    return { sku };
  },
  "DELETE /products/:id": (_body, [id]) => {
    if ([customerData, supplierData].some((d) => d.bills.some((b) => b.lines.some((l) => l.product_id === id)))) {
      throw new Error("ลบไม่ได้: สินค้านี้อยู่ในบิลหรือใบนำเข้าแล้ว");
    }
    return remove(products, id);
  },

  // ---- Chats ----
  "GET /chats": () =>
    [...chats]
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map(({ id, title, updated_at }) => ({ id, title, updated_at })),
  "GET /chats/:id": (_body, [id]) => find(chats, id, "แชท"),
  "PUT /chats/:id": (body, [id]) => {
    const title = (body as { title: string }).title.trim();
    if (!title) throw new Error("ต้องใส่ชื่อแชท");
    const chat = find(chats, id, "แชท");
    chat.title = title;
    return { id: chat.id, title: chat.title, updated_at: chat.updated_at };
  },
  "DELETE /chats/:id": (_body, [id]) => {
    find(chats, id, "แชท");
    return remove(chats, id);
  },
  // The first message creates the chat.
  "POST /chats": (body) => {
    const { message } = body as { message: string };
    const chat: Chat = {
      id: nextId(),
      title: message.slice(0, 40),
      updated_at: new Date().toISOString(),
      messages: [
        { role: "user", text: message },
        { role: "assistant", text: reply(message) },
      ],
    };
    chats.push(chat);
    return chat;
  },
  "POST /chats/:id/messages": (body, [id]) => {
    const { message } = body as { message: string };
    const chat = find(chats, id, "แชท");
    chat.messages.push({ role: "user", text: message }, { role: "assistant", text: reply(message) });
    chat.updated_at = new Date().toISOString();
    return chat;
  },
};
