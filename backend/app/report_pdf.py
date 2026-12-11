"""A customer's purchases by month as a PDF: one row per product, one column per month,
each cell the total volume bought that month (empty when none). A4 landscape.

Fonts, Thai shaping and stacked fractions in names come from bill_pdf.py.
"""
from decimal import Decimal
from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_RIGHT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .bill_pdf import _esc, _product_name, _style, _volume

TITLE = _style("report_title", 18, TA_CENTER, bold=True)
INFO = _style("report_info", 12)
INFO_RIGHT = _style("report_info_right", 12, TA_RIGHT)
HEAD = _style("report_head", 9.5, TA_CENTER, bold=True)
CELL = _style("report_cell", 10)
CELL_C = _style("report_cell_c", 10, TA_CENTER)
CELL_R = _style("report_cell_r", 10, TA_RIGHT)

MAX_MONTHS = 12  # more columns than this do not fit the page


def month_label(year: int, month: int) -> str:
    """(2026, 4) -> '4 / 69': month number, then the last two digits of the Buddhist year (as the app)."""
    return f"{month} / {str(year + 543)[-2:]}"


def report_pdf(party_name: str, months: list[tuple[int, int]], rows: list[dict]) -> bytes:
    """months: (year, month) for each column, oldest first.
    rows: [{name, unit, volumes: {(year, month): Decimal}}], in the order to print."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        leftMargin=12 * mm,
        rightMargin=12 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
        title=f"รายงานสินค้าที่ซื้อ {party_name}",
    )
    width = doc.width
    first, last = months[0], months[-1]
    story = [Paragraph("รายงานสินค้าที่ซื้อ", TITLE), Spacer(1, 3 * mm)]

    info = Table(
        [[Paragraph(f"<b>ลูกค้า </b>  {_esc(party_name)}", INFO),
          Paragraph(f"<b>ช่วงเดือน </b>  {month_label(*first)}  ถึง  {month_label(*last)}", INFO_RIGHT)]],
        colWidths=[width * 0.6, width * 0.4],
    )
    info.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
    ]))
    story += [info, Spacer(1, 3 * mm)]

    if not rows:
        story.append(Paragraph("ไม่มีการซื้อสินค้าในช่วงนี้", CELL_C))
        doc.build(story)
        return buffer.getvalue()

    table_rows = [[Paragraph(h, HEAD) for h in ("ลำดับ", "รายการ", "หน่วย", *(month_label(*m) for m in months))]]
    for i, row in enumerate(rows, start=1):
        volumes: dict[tuple[int, int], Decimal] = row["volumes"]
        table_rows.append([
            Paragraph(str(i), CELL_C),
            _product_name(row["name"], CELL),
            Paragraph(_esc(row["unit"]), CELL_C),
            *(Paragraph(_volume(volumes[m]), CELL_R) if m in volumes else "" for m in months),
        ])

    no_w, unit_w = 11 * mm, 18 * mm
    # The name takes what the months leave, but at least 70 mm; months share the rest evenly.
    month_w = min(24 * mm, (width - no_w - unit_w - 70 * mm) / len(months))
    name_w = width - no_w - unit_w - month_w * len(months)
    table = Table(table_rows, colWidths=[no_w, name_w, unit_w, *[month_w] * len(months)], repeatRows=1)
    table.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eeeeee")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 3),
        ("RIGHTPADDING", (0, 0), (-1, -1), 3),
    ]))
    story.append(table)

    doc.build(story)
    return buffer.getvalue()
