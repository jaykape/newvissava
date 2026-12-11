import type { BillLine, Product } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Dates are shown and typed as day/month/Buddhist year, like the shop's paper records.
// The API keeps "YYYY-MM-DD" with the Western year.
const BE = 543;

// "2026-11-28" -> "28/11/2569"
export function dateLabel(date: string) {
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${Number(y) + BE}`;
}

// "2027-04-13" -> "13 / 4 / 70": no leading zeros, last two digits of the Buddhist year.
export function shortDateLabel(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} / ${m} / ${String(y + BE).slice(-2)}`;
}

// "28/11/2569", "28/11/69", "28-11-2569" or "28.11.2569" -> "2026-11-28"; null if it is not a real date.
// The year is Buddhist: 4 digits, or 2 digits for 25xx.
export function parseThaiDate(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = (m[3].length === 2 ? 2500 + Number(m[3]) : Number(m[3])) - BE;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null; // e.g. 31/02
  return `${year}-${pad(month)}-${pad(day)}`;
}

export const baht = (n: number) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// volume x unit price less the discount, rounded to satang per line, like bill_lines.amount in the database.
export const lineTotal = (l: BillLine) =>
  Math.round((Number(l.volume) || 0) * (Number(l.unit_price) || 0) * (100 - (Number(l.discount) || 0))) / 100;

export const billTotal = (bill: { lines: BillLine[] }) =>
  bill.lines.reduce((sum, l) => sum + lineTotal(l), 0);

// Search: split the query on spaces; the text matches when it contains every piece,
// in any order, ignoring case. "L ชา 4" finds "L 4 หุน ชา". An empty query matches everything.
// Dimensions are folded to "a x b" (as product names are saved), so typing "½x1" still finds "L ½ x 1".
const fold = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/([0-9¼½¾⅛⅜⅝⅞]) *[x×] *(?=[0-9¼½¾⅛⅜⅝⅞])/g, "$1 x ");

export function searchTokens(query: string) {
  return fold(query).split(/\s+/).filter(Boolean);
}

export function matchesAll(text: string, tokens: string[]) {
  const hay = fold(text);
  return tokens.every((t) => hay.includes(t));
}

// The items matching every token, best first. Per token:
//   3: a whole word ("6" in "⧄ 6 หุน", "ชา" in "L 4 หุน ชา")
//   2: a number not inside a bigger number ("6" in "ST-SQ-6H", not in "36x60", "T16" or "1.6"),
//      or a word part at a word's start or end ("กล่อง" in "เหล็กกล่อง", "al" in "AL-SQ")
//   1: anywhere else
// Words split on spaces and - / ( ) , but not "." (so 1.6 stays one number). Ties keep the items' order.
export function searchRank<T>(items: T[], getText: (item: T) => string, tokens: string[]): T[] {
  if (tokens.length === 0) return items;
  const numberAlone = new Map(
    tokens.map((t) => [t, /^[0-9]+$/.test(t) ? new RegExp(`(^|[^0-9.])${t}($|[^0-9.])`) : null]),
  );
  const scored: { item: T; score: number }[] = [];
  for (const item of items) {
    const hay = fold(getText(item));
    if (!tokens.every((t) => hay.includes(t))) continue;
    const words = hay.split(/[\s\-/(),]+/).filter(Boolean);
    let score = 0;
    for (const t of tokens) {
      const alone = numberAlone.get(t);
      if (words.includes(t)) score += 3;
      else if (alone ? alone.test(hay) : words.some((w) => w.startsWith(t) || w.endsWith(t))) score += 2;
      else score += 1;
    }
    scored.push({ item, score });
  }
  return scored.sort((a, b) => b.score - a.score).map((s) => s.item); // sort is stable
}

export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

// "a, b ,c" -> ["a", "b", "c"]
export const splitList = (text: string) =>
  text.split(",").map((s) => s.trim()).filter(Boolean);

// What product search and filters match against: name, SKU and other names.
export function productSearchText(p: Product) {
  return `${p.name_th} ${p.sku} ${p.aliases}`;
}
