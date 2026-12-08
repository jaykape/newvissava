// Shapes the API sends and receives.
// Money, prices and volumes are decimal strings, e.g. "1250.00".
// Dates are "YYYY-MM-DD", months are "YYYY-MM".

export type Tab = "bills" | "customers" | "products" | "prices" | "payments" | "chat";

export type Customer = {
  id: number;
  name: string;
  aliases: string[]; // used for search, not shown in the search list
};

export type Product = {
  id: number;
  sku: string;
  name_th: string;
  unit: string;
  aliases: string; // other names in one string, used for search (contains), not shown in the search list
};

// What a customer was charged for a product on one bill. Prices are not stored:
// the latest bill line for a customer and product is their current price.
// GET /customers/:id/prices?date=  -> latest per product, from bills on or before date
// GET /customers/:id/products/:id/prices -> every bill line, newest first
export type PricePoint = {
  bill_id: number;
  date: string;
  product_id: number;
  volume: string;
  unit_price: string;
};

export type BillLine = {
  product_id: number;
  volume: string;
  unit_price: string; // before the discount; filled from the price list, editable per line
  discount: string; // percent, e.g. "0", "5", "2.5"
};

export type Bill = {
  id: number;
  customer_id: number;
  date: string;
  note: string; // free-text comment, not printed on the PDF
  lines: BillLine[];
};

export type PaymentType = "cash" | "transfer" | "cheque";

export type Payment = {
  id: number;
  customer_id: number;
  type: PaymentType;
  date: string;
  amount: string;
  note: string;
};

// GET /customers/:id/balance
export type Balance = {
  billed: string;
  paid: string;
  balance: string; // billed - paid
};

export type ChatMessage = { role: "user" | "assistant"; text: string };

export type ChatSummary = {
  id: number;
  title: string;
  updated_at: string;
};

export type Chat = ChatSummary & { messages: ChatMessage[] };

// The body for creating or replacing a record: everything except the id.
export type New<T> = Omit<T, "id">;
