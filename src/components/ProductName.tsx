import "./ProductName.css";

// A product name with its fractions drawn stacked (numerator over a bar over denominator).
// The name itself is stored and sent as plain text ("L ½x1¼", "ดอกสว่าน 3/32 นิ้ว"); this is display only.
// backend/app/bill_pdf.py uses the same rules (FRACTION there) so the PDF matches.

const UNICODE_FRACTIONS: Record<string, [string, string]> = {
  "¼": ["1", "4"],
  "½": ["1", "2"],
  "¾": ["3", "4"],
  "⅛": ["1", "8"],
  "⅜": ["3", "8"],
  "⅝": ["5", "8"],
  "⅞": ["7", "8"],
};

// "1¼" or "½", or plain "3/32" / "1 1/4" that is not part of a longer number or a/b/c.
const FRACTION = /(\d+)?([¼½¾⅛⅜⅝⅞])|(?<![\d/.])(?:(\d+) )?(\d+)\/(\d+)(?![\d/])/g;

type Fraction = { whole: string; numerator: string; denominator: string };
export type NamePart = string | Fraction;

// "L ½x1¼" -> ["L ", {whole "", 1/2}, "x", {whole "1", 1/4}]
export function splitFractions(name: string): NamePart[] {
  const parts: NamePart[] = [];
  let last = 0;
  for (const m of name.matchAll(FRACTION)) {
    if (m.index > last) parts.push(name.slice(last, m.index));
    const [numerator, denominator] = m[2] ? UNICODE_FRACTIONS[m[2]] : [m[4], m[5]];
    parts.push({ whole: m[1] ?? m[3] ?? "", numerator, denominator });
    last = m.index + m[0].length;
  }
  if (last < name.length) parts.push(name.slice(last));
  return parts;
}

function FractionView({ whole, numerator, denominator }: Fraction) {
  const fraction = (
    <span className="fraction">
      <span className="fraction-numerator">{numerator}</span>
      {/* hidden, so copying or a screen reader still gives "1/4" */}
      <span className="fraction-slash">/</span>
      <span className="fraction-denominator">{denominator}</span>
    </span>
  );
  if (!whole) return fraction;
  return (
    <span className="mixed-number">
      <span>{whole}</span>
      <span className="fraction-slash"> </span>
      {fraction}
    </span>
  );
}

export default function ProductName({ name }: { name: string }) {
  return (
    <>
      {splitFractions(name).map((part, i) =>
        typeof part === "string" ? part : <FractionView key={i} {...part} />,
      )}
    </>
  );
}
