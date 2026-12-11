"""A bill as a PDF delivery note: "ใบส่งสินค้าชั่วคราว", the lines, the total, and three signature boxes.

Thai needs two things from ReportLab: a font with Thai letters (Sarabun, bundled in app/fonts, SIL OFL)
and text shaping (uharfbuzz), so vowels and tone marks sit in the right place.
Sarabun has no ⧄ or Φ (used in product names), so those come from Noto Sans Math (also bundled, SIL OFL).
Shaping only works through Paragraph (style.shaping=1), so every piece of text here is a Paragraph,
except the digits of stacked fractions in product names (FractionText), which need no shaping.
"""
import re
from decimal import ROUND_HALF_UP, Decimal
from io import BytesIO
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Flowable, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

FONTS = Path(__file__).parent / "fonts"
pdfmetrics.registerFont(TTFont("Sarabun", FONTS / "Sarabun-Regular.ttf"))
pdfmetrics.registerFont(TTFont("Sarabun-Bold", FONTS / "Sarabun-Bold.ttf"))
pdfmetrics.registerFontFamily("Sarabun", normal="Sarabun", bold="Sarabun-Bold")
pdfmetrics.registerFont(TTFont("Symbols", FONTS / "NotoSansMath-Regular.ttf"))

_SARABUN = set(pdfmetrics.getFont("Sarabun").face.charToGlyph)
_SYMBOLS = set(pdfmetrics.getFont("Symbols").face.charToGlyph)


def _style(name: str, size: float = 11, align=TA_LEFT, bold: bool = False) -> ParagraphStyle:
    return ParagraphStyle(
        name,
        fontName="Sarabun-Bold" if bold else "Sarabun",
        fontSize=size,
        leading=size * 1.45,  # room for Thai marks above and below the line
        alignment=align,
        shaping=1,
    )


TITLE = _style("title", 20, TA_CENTER, bold=True)
TEXT = _style("text")
RIGHT = _style("right", align=TA_RIGHT)
HEAD = _style("head", 10, TA_CENTER, bold=True)
SKU = _style("sku", 9)
CELL = _style("cell", 10.5)
CELL_C = _style("cell_c", 10.5, TA_CENTER)
CELL_R = _style("cell_r", 10.5, TA_RIGHT)
TOTAL = _style("total", 12, TA_RIGHT, bold=True)
SIGN = _style("sign", 11, TA_CENTER)


def _esc(text: str) -> str:
    """Text from the database, ready for a Paragraph: HTML-escaped, and any character Sarabun
    lacks (⧄, Φ) drawn in the symbol font instead of as an empty box."""
    out = []
    for ch in text:
        safe = {"&": "&amp;", "<": "&lt;", ">": "&gt;"}.get(ch, ch)
        if ord(ch) not in _SARABUN and ord(ch) in _SYMBOLS:
            safe = f'<font name="Symbols">{safe}</font>'
        out.append(safe)
    return "".join(out)


# Fractions in product names, drawn stacked like the app does (src/components/ProductName.tsx, same rules):
# "1¼" or "½", or plain "3/32" / "1 1/4" that is not part of a longer number or a/b/c.
# The name stays plain text in the database; this is display only.
_UNICODE_FRACTIONS = {"¼": ("1", "4"), "½": ("1", "2"), "¾": ("3", "4"), "⅛": ("1", "8"),
                      "⅜": ("3", "8"), "⅝": ("5", "8"), "⅞": ("7", "8")}
FRACTION = re.compile(r"(\d+)?([¼½¾⅛⅜⅝⅞])|(?<![\d/.])(?:(\d+) )?(\d+)/(\d+)(?![\d/])")


def _split_fractions(name: str) -> list:
    """'L ½x1¼' -> ['L ', ('1', '2'), 'x1', ('1', '4')]: text, with each whole number kept in the text."""
    parts, last = [], 0
    for m in FRACTION.finditer(name):
        whole = m.group(1) or m.group(3) or ""
        parts.append(name[last:m.start()] + whole)
        parts.append(_UNICODE_FRACTIONS[m.group(2)] if m.group(2) else (m.group(4), m.group(5)))
        last = m.end()
    parts.append(name[last:])
    return [p for p in parts if p != ""]


class FractionText(Flowable):
    """One line of text with stacked fractions. Text pieces are shaped Paragraphs; each fraction is
    its numerator over a bar over its denominator at 0.75 size. A name too wide for its cell is
    drawn as a plain, wrapping Paragraph instead (fractions then show as ½ or 3/32)."""

    SCALE = 0.75

    def __init__(self, name: str, style: ParagraphStyle):
        super().__init__()
        self.parts = _split_fractions(name)
        self.style = style
        self.plain = Paragraph(_esc(name), style)
        self.use_plain = False
        self.layout: list = []

    def wrap(self, avail_width, avail_height):
        st = self.style
        space = stringWidth(" ", st.fontName, st.fontSize)
        small = st.fontSize * self.SCALE
        pad = small * 0.12
        x, self.layout = 0.0, []
        for part in self.parts:
            if isinstance(part, str):
                core = part.strip(" ")
                x += (len(part) - len(part.lstrip(" "))) * space
                if core:
                    para = Paragraph(_esc(core), st)
                    para.wrap(10_000, avail_height)
                    self.layout.append((x, para))
                    x += max(para.getActualLineWidths0())
                x += (len(part) - len(part.rstrip(" "))) * space if core else 0
            else:
                num, den = part
                w = max(stringWidth(num, st.fontName, small), stringWidth(den, st.fontName, small)) + 2 * pad
                x += small * 0.08
                self.layout.append((x, num, den, w))
                x += w + small * 0.08
        if x > avail_width:
            self.use_plain = True
            return self.plain.wrap(avail_width, avail_height)
        self.use_plain = False
        self.width, self.height = x, st.leading
        return self.width, self.height

    def split(self, avail_width, avail_height):
        return []

    def draw(self):
        if self.use_plain:
            self.plain.drawOn(self.canv, 0, 0)
            return
        st, canv = self.style, self.canv
        small = st.fontSize * self.SCALE
        baseline = self.height - st.fontSize  # where Paragraph puts the first line's baseline
        bar = baseline + st.fontSize * 0.33  # about the middle of a digit
        gap = small * 0.15
        canv.setFillColor(st.textColor)
        canv.setStrokeColor(st.textColor)
        canv.setLineWidth(0.5)
        canv.setFont(st.fontName, small)
        for item in self.layout:
            if len(item) == 2:
                x, para = item
                para.drawOn(canv, x, 0)
            else:
                x, num, den, w = item
                canv.drawCentredString(x + w / 2, bar + gap, num)
                canv.drawCentredString(x + w / 2, bar - gap - small * 0.72, den)
                canv.line(x, bar, x + w, bar)


def _product_name(name: str, style: ParagraphStyle) -> Flowable:
    return FractionText(name, style) if FRACTION.search(name) else Paragraph(_esc(name), style)


def _money(value: Decimal) -> str:
    return f"{value:,.2f}".rstrip("0").rstrip(".")


def _volume(value: Decimal) -> str:
    """10 -> "10", 2.50 -> "2.5", 1500 -> "1,500"."""
    return f"{value.normalize():,f}"


def _percent(value: Decimal) -> str:
    """The discount cell: "5%", "2.5%", or empty for no discount."""
    return f"{value.normalize():f}%" if value else ""


def _thai_date(iso: str) -> str:
    """'2026-11-28' -> '28/11/2569' (day/month/Buddhist year, as in the app)."""
    y, m, d = iso.split("-")
    return f"{d}/{m}/{int(y) + 543}"


def bill_pdf(bill: dict, customer_name: str, products: dict[int, dict]) -> bytes:
    """bill: {id, date, lines: [{product_id, volume, unit_price, discount}]} with decimal strings, as the API sends it.
    products: product id -> {sku, name_th, unit}; name_th is the name to print (printed_name if set)."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=15 * mm,
        rightMargin=15 * mm,
        topMargin=15 * mm,
        bottomMargin=15 * mm,
        title=f"ใบส่งสินค้าชั่วคราว B-{bill['id']}",
    )
    width = doc.width
    story = [Paragraph("ใบส่งสินค้าชั่วคราว", TITLE), Spacer(1, 4 * mm)]

    # Customer on the left; bill number and date on the right.
    INFO = _style("info", 13)
    INFO_RIGHT = _style("info_right", 13, TA_RIGHT)

    info = Table(
        [
            ["", Paragraph(f"<b>เลขที่ </b>  B-{bill['id']}", RIGHT)],
            [
                Paragraph(f"<b>ลูกค้า </b>  {_esc(customer_name)}", INFO),
                Paragraph(
                    f"<b>วันที่ </b>  {_thai_date(bill['date'])}", INFO_RIGHT),
            ],
        ],
        colWidths=[width * 0.65, width * 0.35],
    )

    info.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, 0), 3),
        ])
    )
    story += [info, Spacer(1, 3 * mm)]

    # The lines.
    rows = [[Paragraph(h, HEAD) for h in (
        "ลำดับ", "รายการ", "จำนวน", "หน่วย", "ราคา/หน่วย", "ส่วนลด", "จำนวนเงิน")]]
    total = Decimal(0)
    for i, line in enumerate(bill["lines"], start=1):
        product = products.get(line["product_id"], {
                               "sku": "", "name_th": "?", "unit": ""})
        volume = Decimal(line["volume"])
        unit_price = Decimal(line["unit_price"])
        discount = Decimal(line["discount"])
        # The same as bill_lines.amount in the database (sql/01_schema.sql): round() there rounds half up.
        amount = (volume * unit_price * (100 - discount) / 100).quantize(Decimal("0.01"), ROUND_HALF_UP)
        total += amount
        rows.append(
            [
                Paragraph(str(i), CELL_C),
                _product_name(product["name_th"], CELL),
                Paragraph(_volume(volume), CELL_R),
                Paragraph(_esc(product["unit"]), CELL_C),
                Paragraph(_money(unit_price), CELL_R),
                Paragraph(_percent(discount), CELL_R),
                Paragraph(_money(amount), CELL_R),
            ]
        )
    rows.append(["", "", "", "", Paragraph(
        "รวมทั้งสิ้น", TOTAL), "", Paragraph(_money(total), TOTAL)])

    fractions = [0.07, 0.30, 0.11, 0.10, 0.15, 0.09, 0.16]
    lines = Table(rows, colWidths=[width * f for f in fractions], repeatRows=1)
    last = len(rows) - 1
    lines.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, last - 1), 0.5, colors.grey),
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eeeeee")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("SPAN", (0, last), (3, last)),
                ("SPAN", (4, last), (5, last)),  # "รวมทั้งสิ้น" over the price and discount columns
                ("TOPPADDING", (0, 0), (-1, -1), 2),
                ("TOPPADDING", (6, last), (-1, last), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story += [lines, Spacer(1, 18 * mm)]

    # Three signature boxes, kept together on one page.
    def signature(role: str) -> list:
        return [
            Paragraph("ลงชื่อ ........................................", SIGN),
            Paragraph(role, SIGN),
        ]

    signs = Table([[signature("ผู้รับของ"), signature("ผู้ส่งของ"),
                  signature("ผู้เช็คของ")]], colWidths=[width / 3] * 3)
    signs.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
    story.append(KeepTogether([signs]))

    doc.build(story)
    return buffer.getvalue()
