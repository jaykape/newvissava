// Shapes the API sends and receives.
// Money, prices and volumes are decimal strings, e.g. "1250.00".
// Dates are "YYYY-MM-DD", months are "YYYY-MM".
//
// The shop has two sides that work the same way (src/sides.ts): customers with bills and payments,
// and suppliers with incoming batches (นำเข้า) and payments to them. Both use the shapes below:
// a "party" is a customer or a supplier, and a "bill" is a bill or an incoming batch.

export type Tab =
  | "bills" | "payments" | "prices" | "customers"
  | "purchases" | "supplier-payments" | "costs" | "suppliers"
  | "products" | "chat";

export type Party = {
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
  printed_name: string; // ชื่อในบิล: printed on PDFs instead of name_th; "" = name_th
  // The last stock count: stock_count was on hand at the end of stock_date. Both null: never counted.
  stock_count: string | null;
  stock_date: string | null;
  // stock_count + incoming after stock_date - billed after it; null if never counted. Can be negative.
  remaining: string | null;
};

// The body for creating or changing a product. Empty stock_count with null stock_date: not counted.
export type ProductIn = Omit<Product, "id" | "remaining" | "stock_count"> & { stock_count: string };

// POST /products/suggest-sku: the body, and the one AI-guessed SKU (not taken by any product) it returns.
export type SkuSuggestionIn = { name_th: string; unit: string };
export type SkuSuggestion = { sku: string };

// What a party was charged (or charged the shop) for a product on one bill. Prices are not stored:
// the latest bill line for a party and product is their current price.
// GET /customers/:id/prices?date=  -> latest per product, from bills on or before date
// GET /customers/:id/products/:id/prices -> every bill line, newest first
// (the same under /suppliers, from incoming batches)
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
  party_id: number; // the customer, or the supplier for an incoming batch
  date: string;
  note: string; // free-text comment, not printed on the PDF
  old_id: string | null; // number on the old paper bill, digits and slashes only ("091/2453"); unique per side
  lines: BillLine[];
};

export type PaymentType = "cash" | "transfer" | "cheque";

export type Payment = {
  id: number;
  party_id: number;
  type: PaymentType;
  date: string;
  amount: string;
  note: string;
};

// GET /customers/:id/balance (and /suppliers/:id/balance)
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
