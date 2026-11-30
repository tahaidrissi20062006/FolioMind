import re
from io import BytesIO
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.shared import Pt, RGBColor


def _apply_paragraph_direction(paragraph, is_rtl: bool):
    if is_rtl:
        pPr = paragraph._p.get_or_add_pPr()
        bidi = OxmlElement("w:bidi")
        pPr.append(bidi)
        paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT


def _add_formatted_runs(
    paragraph, text: str, is_rtl: bool, base_color: RGBColor | None = None
):
    tokens = re.split(r"(\*\*[^*]+\*\*|`[^`]+`)", text)
    for token in tokens:
        if not token:
            continue
        is_bold = False
        clean_tok = token
        if token.startswith("**") and token.endswith("**") and len(token) > 4:
            is_bold = True
            clean_tok = token[2:-2]
        elif token.startswith("`") and token.endswith("`") and len(token) > 2:
            clean_tok = token[1:-1]

        run = paragraph.add_run(clean_tok)
        run.bold = is_bold
        run.font.name = "Arial"
        run.font.size = Pt(11.5)
        if base_color:
            run.font.color.rgb = base_color
        if is_rtl:
            rPr = run._r.get_or_add_rPr()
            rtl = OxmlElement("w:rtl")
            rPr.append(rtl)


def generate_docx_bytes(title: str, markdown_content: str) -> bytes:
    """Convert Markdown research output into a styled, RTL-aware Microsoft Word (.docx) file."""
    doc = Document()
    is_rtl = bool(re.search(r"[\u0600-\u06FF]", f"{title}\n{markdown_content}"))

    title_para = doc.add_paragraph()
    _apply_paragraph_direction(title_para, is_rtl)
    title_run = title_para.add_run(title)
    title_run.bold = True
    title_run.font.name = "Arial"
    title_run.font.size = Pt(16)
    title_run.font.color.rgb = RGBColor(30, 27, 75)
    if is_rtl:
        title_run._r.get_or_add_rPr().append(OxmlElement("w:rtl"))

    sub_para = doc.add_paragraph()
    _apply_paragraph_direction(sub_para, is_rtl)
    sub_text = (
        "تم التصدير بواسطة FolioMind AI Research Studio"
        if is_rtl
        else "Exported via FolioMind AI Research Studio"
    )
    sub_run = sub_para.add_run(sub_text)
    sub_run.font.name = "Arial"
    sub_run.font.size = Pt(9.5)
    sub_run.font.color.rgb = RGBColor(100, 116, 139)
    if is_rtl:
        sub_run._r.get_or_add_rPr().append(OxmlElement("w:rtl"))

    doc.add_paragraph()

    for raw_line in markdown_content.splitlines():
        line = raw_line.strip()
        if not line:
            doc.add_paragraph()
            continue

        if re.match(r"^(-{3,}|\*{3,})$", line):
            hr_p = doc.add_paragraph("________________________________________")
            _apply_paragraph_direction(hr_p, is_rtl)
            continue

        if line.startswith("### "):
            p = doc.add_paragraph()
            _apply_paragraph_direction(p, is_rtl)
            r = p.add_run(line[4:])
            r.bold = True
            r.font.name = "Arial"
            r.font.size = Pt(12.5)
            r.font.color.rgb = RGBColor(3, 105, 161)
            if is_rtl:
                r._r.get_or_add_rPr().append(OxmlElement("w:rtl"))
            continue

        if line.startswith("## "):
            p = doc.add_paragraph()
            _apply_paragraph_direction(p, is_rtl)
            r = p.add_run(line[3:])
            r.bold = True
            r.font.name = "Arial"
            r.font.size = Pt(14)
            r.font.color.rgb = RGBColor(49, 46, 129)
            if is_rtl:
                r._r.get_or_add_rPr().append(OxmlElement("w:rtl"))
            continue

        if line.startswith("# "):
            p = doc.add_paragraph()
            _apply_paragraph_direction(p, is_rtl)
            r = p.add_run(line[2:])
            r.bold = True
            r.font.name = "Arial"
            r.font.size = Pt(15.5)
            r.font.color.rgb = RGBColor(15, 23, 42)
            if is_rtl:
                r._r.get_or_add_rPr().append(OxmlElement("w:rtl"))
            continue

        if line.startswith("> "):
            p = doc.add_paragraph()
            _apply_paragraph_direction(p, is_rtl)
            _add_formatted_runs(p, f"❝ {line[2:]} ❞", is_rtl, RGBColor(71, 85, 105))
            continue

        if re.match(r"^[-*•]\s+", line):
            clean_bullet = re.sub(r"^[-*•]\s+", "", line)
            p = doc.add_paragraph()
            _apply_paragraph_direction(p, is_rtl)
            _add_formatted_runs(p, f"• {clean_bullet}", is_rtl, RGBColor(30, 41, 59))
            continue

        p = doc.add_paragraph()
        _apply_paragraph_direction(p, is_rtl)
        _add_formatted_runs(p, line, is_rtl, RGBColor(30, 41, 59))

    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()