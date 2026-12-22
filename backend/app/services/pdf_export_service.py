import html
import io
import re
import fitz

_INLINE_TOKEN_RE = re.compile(r"(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)")
_TABLE_SEP_RE = re.compile(r"^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?$")
_MAX_PDF_PAGES = 200


def _has_arabic(text: str) -> bool:
    return bool(re.search(r"[\u0600-\u06FF]", text))


def _inline_md_to_html(text: str) -> str:
    parts = _INLINE_TOKEN_RE.split(text)
    out: list[str] = []
    for part in parts:
        if not part:
            continue
        if part.startswith("`") and part.endswith("`") and len(part) >= 2:
            out.append(f"<code>{html.escape(part[1:-1])}</code>")
        elif part.startswith("**") and part.endswith("**") and len(part) >= 4:
            out.append(f"<strong>{html.escape(part[2:-2])}</strong>")
        elif part.startswith("*") and part.endswith("*") and len(part) >= 2:
            out.append(f"<em>{html.escape(part[1:-1])}</em>")
        else:
            out.append(html.escape(part))
    return "".join(out)


def _split_table_cells(row: str) -> list[str]:
    trimmed = row.strip().strip("|")
    return [c.strip() for c in trimmed.split("|")]


def _markdown_to_html_body(md_text: str) -> str:
    lines = md_text.splitlines()
    blocks: list[str] = []
    list_tag: str | None = None
    in_code = False
    code_lines: list[str] = []
    i = 0

    def close_list() -> None:
        nonlocal list_tag
        if list_tag:
            blocks.append(f"</{list_tag}>")
            list_tag = None

    while i < len(lines):
        raw_line = lines[i]
        line = raw_line.strip()

        if line.startswith("```"):
            close_list()
            if in_code:
                blocks.append(f"<pre><code>{html.escape(chr(10).join(code_lines))}</code></pre>")
                code_lines = []
                in_code = False
            else:
                in_code = True
                code_lines = []
            i += 1
            continue

        if in_code:
            code_lines.append(raw_line)
            i += 1
            continue

        if not line:
            close_list()
            i += 1
            continue

        if line == "---":
            close_list()
            blocks.append("<hr/>")
            i += 1
            continue

        if "|" in line and i + 1 < len(lines) and _TABLE_SEP_RE.match(lines[i + 1].strip()):
            close_list()
            headers = _split_table_cells(line)
            head_html = "".join(f"<th>{_inline_md_to_html(h)}</th>" for h in headers)
            body_rows_html: list[str] = []
            j = i + 2
            while j < len(lines) and "|" in lines[j].strip():
                cells = _split_table_cells(lines[j])
                row_html = "".join(
                    f"<td>{_inline_md_to_html(cells[idx] if idx < len(cells) else '')}</td>"
                    for idx in range(len(headers))
                )
                body_rows_html.append(f"<tr>{row_html}</tr>")
                j += 1
            blocks.append(
                f"<table><thead><tr>{head_html}</tr></thead><tbody>{''.join(body_rows_html)}</tbody></table>"
            )
            i = j
            continue

        if line.startswith("### "):
            close_list()
            blocks.append(f"<h3>{_inline_md_to_html(line[4:])}</h3>")
        elif line.startswith("## "):
            close_list()
            blocks.append(f"<h2>{_inline_md_to_html(line[3:])}</h2>")
        elif line.startswith("# "):
            close_list()
            blocks.append(f"<h1>{_inline_md_to_html(line[2:])}</h1>")
        elif line.startswith("> "):
            close_list()
            blocks.append(f"<blockquote>{_inline_md_to_html(line[2:])}</blockquote>")
        elif re.match(r"^[-*•]\s+", line):
            if list_tag != "ul":
                close_list()
                blocks.append("<ul>")
                list_tag = "ul"
            item_txt = re.sub(r"^[-*•]\s+", "", line)
            blocks.append(f"<li>{_inline_md_to_html(item_txt)}</li>")
        elif re.match(r"^\d+[.)]\s+", line):
            if list_tag != "ol":
                close_list()
                blocks.append("<ol>")
                list_tag = "ol"
            item_txt = re.sub(r"^\d+[.)]\s+", "", line)
            blocks.append(f"<li>{_inline_md_to_html(item_txt)}</li>")
        else:
            close_list()
            blocks.append(f"<p>{_inline_md_to_html(line)}</p>")

        i += 1

    if in_code and code_lines:
        blocks.append(f"<pre><code>{html.escape(chr(10).join(code_lines))}</code></pre>")
    close_list()

    return "\n".join(blocks)


def generate_pdf_bytes(title: str, content: str, language: str = "auto") -> bytes:
    is_rtl = language == "ar" or _has_arabic(f"{title}\n{content}")
    html_lang = "ar" if is_rtl else (language if language in ("en", "fr") else "en")
    direction = "rtl" if is_rtl else "ltr"
    align = "right" if is_rtl else "left"
    border_side = "border-right" if is_rtl else "border-left"
    pad_side = "padding-right" if is_rtl else "padding-left"

    body_html = _markdown_to_html_body(content)
    safe_title = html.escape(title.strip() or "FolioMind Export")

    full_html = f"""<!DOCTYPE html>
<html lang="{html_lang}" dir="{direction}">
<head>
<meta charset="utf-8"/>
<style>
  body {{
    font-family: sans-serif;
    direction: {direction};
    text-align: {align};
    color: #1e293b;
    font-size: 11pt;
    line-height: 1.65;
  }}
  .doc-header {{
    border-bottom: 2px solid #4f46e5;
    padding-bottom: 10px;
    margin-bottom: 16px;
  }}
  .brand {{
    font-size: 8.5pt;
    color: #6366f1;
    font-weight: bold;
    margin-bottom: 4px;
  }}
  .main-title {{
    font-size: 16pt;
    font-weight: bold;
    color: #0f172a;
    margin: 0;
  }}
  h1 {{ font-size: 14pt; color: #0f172a; margin-top: 16px; margin-bottom: 6px; }}
  h2 {{ font-size: 12.5pt; color: #312e81; margin-top: 14px; margin-bottom: 6px; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; }}
  h3 {{ font-size: 11.5pt; color: #1e40af; margin-top: 10px; margin-bottom: 4px; }}
  p {{ margin-top: 0; margin-bottom: 8px; }}
  ul, ol {{ margin-top: 4px; margin-bottom: 10px; {pad_side}: 18px; }}
  li {{ margin-bottom: 5px; }}
  blockquote {{
    margin: 8px 0;
    {border_side}: 3px solid #6366f1;
    {pad_side}: 10px;
    color: #475569;
    background-color: #f8fafc;
    padding-top: 4px;
    padding-bottom: 4px;
  }}
  pre {{
    direction: ltr;
    text-align: left;
    background-color: #0f172a;
    color: #e2e8f0;
    padding: 8px;
    font-size: 9pt;
    font-family: monospace;
  }}
  code {{ font-family: monospace; font-size: 9.5pt; color: #3730a3; }}
  table {{ width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 9.5pt; }}
  th, td {{ border: 1px solid #cbd5e1; padding: 5px; text-align: {align}; }}
  th {{ background-color: #eef2ff; color: #0f172a; }}
  hr {{ border: none; border-top: 1px solid #cbd5e1; margin: 12px 0; }}
</style>
</head>
<body>
  <div class="doc-header">
    <div class="brand">FolioMind AI Research Studio</div>
    <div class="main-title">{safe_title}</div>
  </div>
  {body_html}
</body>
</html>
"""

    mediabox = fitz.paper_rect("a4")
    where = mediabox + (42, 46, -42, -46)
    story = fitz.Story(html=full_html)
    buf = io.BytesIO()
    writer = fitz.DocumentWriter(buf)

    more = True
    page_count = 0
    while more and page_count < _MAX_PDF_PAGES:
        device = writer.begin_page(mediabox)
        more, _ = story.place(where)
        story.draw(device)
        writer.end_page()
        page_count += 1

    writer.close()
    return buf.getvalue()