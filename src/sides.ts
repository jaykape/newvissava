// The two sides of the shop. Customers buy (บิล); suppliers sell to the shop (นำเข้า).
// The pages for parties, bills, payments and prices are written once and get a side,
// which gives their API paths and the Thai words that differ (the backend's twin is backend/app/sides.py).
export type Side = {
  parties: "/customers" | "/suppliers";
  bills: "/bills" | "/purchases";
  payments: "/payments" | "/supplier-payments";
  pdf: boolean; // bills can be downloaded as a PDF, and each party has a monthly report PDF
  idPrefix: string; // a bill's number is idPrefix + id: B-12, N-3
  party: string; // ลูกค้า
  bill: string; // บิล (one document)
  billsTitle: string; // page title
  newBill: string; // button that opens a new one
  paymentsTitle: string;
  pricesTitle: string;
  // The balance boxes: total billed, paid, still owed
  billedLabel: string;
  paidLabel: string;
  owedLabel: string;
};

export const CUSTOMER_SIDE: Side = {
  parties: "/customers",
  bills: "/bills",
  payments: "/payments",
  pdf: true,
  idPrefix: "B-",
  party: "ลูกค้า",
  bill: "บิล",
  billsTitle: "บิล",
  newBill: "เปิดบิลใหม่",
  paymentsTitle: "รับชำระเงิน",
  pricesTitle: "ราคา",
  billedLabel: "ยอดบิลรวม",
  paidLabel: "ชำระแล้ว",
  owedLabel: "คงค้าง",
};

export const SUPPLIER_SIDE: Side = {
  parties: "/suppliers",
  bills: "/purchases",
  payments: "/supplier-payments",
  pdf: false,
  idPrefix: "N-",
  party: "ซัพพลายเออร์",
  bill: "ใบนำเข้า",
  billsTitle: "นำเข้า",
  newBill: "นำเข้าใหม่",
  paymentsTitle: "การจ่ายเงิน",
  pricesTitle: "ราคาทุน",
  billedLabel: "ยอดนำเข้ารวม",
  paidLabel: "จ่ายแล้ว",
  owedLabel: "ค้างจ่าย",
};
