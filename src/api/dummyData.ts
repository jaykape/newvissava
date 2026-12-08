// A pretend backend that lives in memory. It resets when the page reloads.
// Each entry answers one "METHOD /path" and gets the request body and the ids in the path.
// Throwing an Error acts like the server rejecting the request; the message is shown as is.
import type { Bill, Chat, Customer, New, Payment, PricePoint, Product } from "../types";
import { billTotal } from "../utils";

let lastId = 100;
const nextId = () => ++lastId;

const customers: Customer[] = [
  { id: 1, name: "คุณสมชาย ใจดี", aliases: ["สมชาย", "ชาย"] },
  { id: 2, name: "ร้านพรชัย", aliases: ["พรชัย"] },
  { id: 3, name: "บจก. ไทยเหล็ก", aliases: ["ไทยเหล็ก"] },
];

const products: Product[] = [
  { id: 1, sku: "AL-L-4H-WH", name_th: "L 4 หุน อบขาว", unit: "เส้น", aliases: "ฉากขาว" },
  { id: 2, sku: "ST-SQ-8H", name_th: "เหล็กกล่อง ⧄ 1 นิ้ว", unit: "เส้น", aliases: "" },
  { id: 3, sku: "AL-L-4H-MF", name_th: "L 4 หุน ไม่ชุบ", unit: "เส้น", aliases: "" },
];

// Prices are not stored: they are read from these bills (see pricePoints below).
const bills: Bill[] = [
  { id: 1, customer_id: 1, date: "2026-10-25", note: "", lines: [{ product_id: 1, volume: "8", unit_price: "82.00", discount: "0" }] },
  {
    id: 2,
    customer_id: 2,
    date: "2026-11-10",
    note: "ส่งหน้าร้าน",
    lines: [
      { product_id: 1, volume: "15", unit_price: "80.00", discount: "0" },
      { product_id: 3, volume: "5", unit_price: "68.00", discount: "0" },
    ],
  },
  { id: 3, customer_id: 3, date: "2026-11-15", note: "", lines: [{ product_id: 2, volume: "30", unit_price: "29.00", discount: "0" }] },
  {
    id: 4,
    customer_id: 1,
    date: "2026-11-28",
    note: "",
    lines: [
      { product_id: 1, volume: "10", unit_price: "85.00", discount: "0" },
      { product_id: 2, volume: "20", unit_price: "30.00", discount: "0" },
    ],
  },
];

const payments: Payment[] = [
  { id: 1, customer_id: 1, type: "transfer", date: "2026-11-30", amount: "1000.00", note: "" },
];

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

function checkCustomer(c: New<Customer>, id?: number) {
  if (!c.name.trim()) throw new Error("ต้องใส่ชื่อลูกค้า");
  if (customers.some((x) => x.name === c.name.trim() && x.id !== id)) throw new Error("มีลูกค้าชื่อนี้แล้ว");
}

function checkProduct(p: New<Product>, id?: number) {
  if (!p.sku.trim() || !p.name_th.trim()) throw new Error("ต้องใส่รหัสและชื่อสินค้า");
  if (products.some((x) => x.sku === p.sku.trim() && x.id !== id)) throw new Error(`รหัส ${p.sku} มีอยู่แล้ว`);
}

// Store money as "90.00", whatever was typed.
const money = (text: string) => Number(text).toFixed(2);

// Every line this customer was billed, newest first, optionally only on or before a date.
function pricePoints(customerId: number, upTo?: string): PricePoint[] {
  return bills
    .filter((b) => b.customer_id === customerId && (!upTo || b.date <= upTo))
    .sort(byDateDesc)
    .flatMap((b) => b.lines.map((l) => ({ bill_id: b.id, date: b.date, ...l })));
}

function checkBill(b: New<Bill>) {
  find(customers, b.customer_id, "ลูกค้า");
  if (b.lines.length === 0) throw new Error("ยังไม่มีสินค้าในบิล");
  for (const l of b.lines) {
    const product = find(products, l.product_id, "สินค้า");
    if (!(Number(l.volume) > 0)) throw new Error(`จำนวนไม่ถูกต้อง: ${product.name_th}`);
    if (!NUMBER.test(l.unit_price)) throw new Error(`ราคาไม่ถูกต้อง: ${product.name_th}`);
    const discount = l.discount.trim().replace(/%$/, "").trim() || "0";
    if (!NUMBER.test(discount) || Number(discount) > 100) throw new Error(`ส่วนลดไม่ถูกต้อง (0–100%): ${product.name_th}`);
  }
}

function checkPayment(p: New<Payment>) {
  find(customers, p.customer_id, "ลูกค้า");
  if (!NUMBER.test(p.amount) || Number(p.amount) <= 0) throw new Error("จำนวนเงินไม่ถูกต้อง");
}

function balanceOf(customerId: number) {
  const billed = bills.filter((b) => b.customer_id === customerId).reduce((s, b) => s + billTotal(b), 0);
  const paid = payments.filter((p) => p.customer_id === customerId).reduce((s, p) => s + Number(p.amount), 0);
  return { billed: billed.toFixed(2), paid: paid.toFixed(2), balance: (billed - paid).toFixed(2) };
}

function reply(message: string) {
  if (message.includes("ค้าง")) {
    const lines = customers
      .map((c) => ({ name: c.name, ...balanceOf(c.id) }))
      .filter((c) => Number(c.balance) > 0)
      .map((c) => `${c.name}: ค้าง ${c.balance} บาท`);
    return lines.length ? lines.join("\n") : "ไม่มีลูกค้าค้างชำระ";
  }
  return `(ทดสอบ) ได้รับข้อความ: ${message}\nลองถามว่า "ใครค้างบ้าง"`;
}

const byDateDesc = (a: { date: string; id: number }, b: { date: string; id: number }) =>
  b.date.localeCompare(a.date) || b.id - a.id;

type Handler = (body: unknown, ids: number[], query: URLSearchParams) => unknown;

export const dummy: Record<string, Handler> = {
  // ---- Customers ----
  "GET /customers": () => customers,
  "POST /customers": (body) => {
    const c = body as New<Customer>;
    checkCustomer(c);
    const customer = { ...c, id: nextId() };
    customers.push(customer);
    return customer;
  },
  "PUT /customers/:id": (body, [id]) => {
    checkCustomer(body as New<Customer>, id);
    return replace(customers, id, body as New<Customer>, "ลูกค้า");
  },
  "DELETE /customers/:id": (_body, [id]) => {
    if (bills.some((b) => b.customer_id === id) || payments.some((p) => p.customer_id === id)) {
      throw new Error("ลบไม่ได้: ลูกค้านี้มีบิลหรือการชำระเงินแล้ว");
    }
    return remove(customers, id);
  },
  "GET /customers/:id/balance": (_body, [id]) => balanceOf(id),

  // ---- Products ----
  "GET /products": () => products,
  "POST /products": (body) => {
    const p = body as New<Product>;
    checkProduct(p);
    const product = { ...p, id: nextId() };
    products.push(product);
    return product;
  },
  "PUT /products/:id": (body, [id]) => {
    checkProduct(body as New<Product>, id);
    return replace(products, id, body as New<Product>, "สินค้า");
  },
  "DELETE /products/:id": (_body, [id]) => {
    if (bills.some((b) => b.lines.some((l) => l.product_id === id))) {
      throw new Error("ลบไม่ได้: สินค้านี้อยู่ในบิลแล้ว");
    }
    return remove(products, id);
  },

  // ---- Prices ----
  // Read-only: prices come from bills.
  // Latest per product (the first one met, newest first), from bills on or before ?date=.
  "GET /customers/:id/prices": (_body, [customerId], query) => {
    const latest = new Map<number, PricePoint>();
    for (const p of pricePoints(customerId, query.get("date") ?? undefined)) {
      if (!latest.has(p.product_id)) latest.set(p.product_id, p);
    }
    return [...latest.values()];
  },
  "GET /customers/:id/products/:id/prices": (_body, [customerId, productId]) =>
    pricePoints(customerId).filter((p) => p.product_id === productId),

  // ---- Bills ----
  "GET /bills": () => [...bills].sort(byDateDesc),
  "POST /bills": (body) => {
    const b = body as New<Bill>;
    checkBill(b);
    const bill = { ...b, id: nextId() };
    bills.push(bill);
    return bill;
  },
  "PUT /bills/:id": (body, [id]) => {
    checkBill(body as New<Bill>);
    return replace(bills, id, body as New<Bill>, "บิล");
  },
  "DELETE /bills/:id": (_body, [id]) => remove(bills, id),

  // ---- Payments ----
  "GET /customers/:id/payments": (_body, [customerId]) =>
    payments.filter((p) => p.customer_id === customerId).sort(byDateDesc),
  "POST /payments": (body) => {
    const p = body as New<Payment>;
    checkPayment(p);
    const payment = { ...p, amount: money(p.amount), id: nextId() };
    payments.push(payment);
    return payment;
  },
  "PUT /payments/:id": (body, [id]) => {
    const p = body as New<Payment>;
    checkPayment(p);
    return replace(payments, id, { ...p, amount: money(p.amount) }, "การชำระเงิน");
  },
  "DELETE /payments/:id": (_body, [id]) => remove(payments, id),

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

