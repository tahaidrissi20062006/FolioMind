import html
import io
import re
import fitz


def _has_arabic(text: str) -> bool:
    return bool(re.search(r"[\u0600-\u06FF]", text))


def _inline_md_to_html(text: str) -> str:
    escaped = html.escape(text)
    escaped = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", escaped)
    escaped = re.sub(r"\*(.+?)\*", r"<em>\1</em>", escaped)
    escaped = re.sub(r"`(.+?)`", r"<code>\1</code>", escaped)
    return escaped


def _markdown_to_html_body(md_text: str) -> str:
    blocks: list[str] = []
    in_list = False

    for raw_line in md_text.splitlines():
        line = raw_line.strip()
        if not line:
            if in_list:
                blocks.append("</ul>")
                in_list = False
            continue

        if line == "---":
            if in_list:
                blocks.append("</ul>")
                in_list = False
            blocks.append("<hr/>")
            continue

        if line.startswith("### "):
            if in_list:
                blocks.append("</ul>")
                in_list = False
            blocks.append(f"<h3>{_inline_md_to_html(line[4:])}</h3>")
        elif line.startswith("## "):
            if in_list:
                blocks.append("</ul>")
                in_list = False
            blocks.append(f"<h2>{_inline_md_to_html(line[3:])}</h2>")
        elif line.startswith("# "):
            if in_list:
                blocks.append("</ul>")
                in_list = False
            blocks.append(f"<h1>{_inline_md_to_html(line[2:])}</h1>")
        elif line.startswith("> "):
            if in_list:
                blocks.append("</ul>")
                in_list = False
            blocks.append(f"<blockquote>{_inline_md_to_html(line[2:])}</blockquote>")
        elif re.match(r"^[-*•]\s+", line):
            if not in_list:
                blocks.append("<ul>")
                in_list = True
            item_txt = re.sub(r"^[-*•]\s+", "", line)
            blocks.append(f"<li>{_inline_md_to_html(item_txt)}</li>")
        else:
            if in_list:
                blocks.append("</ul>")
                in_list = False
            blocks.append(f"<p>{_inline_md_to_html(line)}</p>")

    if in_list:
        blocks.append("</ul>")

    return "\n".join(blocks)


def generate_pdf_bytes(title: str, content: str, language: str = "auto") -> bytes:
    is_rtl = language == "ar" or _has_arabic(f"{title}\n{content}")
    direction = "rtl" if is_rtl else "ltr"
    align = "right" if is_rtl else "left"
    border_side = "border-right" if is_rtl else "border-left"
    pad_side = "padding-right" if is_rtl else "padding-left"

    body_html = _markdown_to_html_body(content)
    safe_title = html.escape(title.strip() or "FolioMind Export")

    full_html = f"""<!DOCTYPE html>
<html dir="{direction}">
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
  h1 {{
    font-size: 14pt;
    color: #0f172a;
    margin-top: 16px;
    margin-bottom: 6px;
  }}
  h2 {{
    font-size: 12.5pt;
    color: #312e81;
    margin-top: 14px;
    margin-bottom: 6px;
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 3px;
  }}
  h3 {{
    font-size: 11.5pt;
    color: #1e40af;
    margin-top: 10px;
    margin-bottom: 4px;
  }}
  p {{
    margin-top: 0;
    margin-bottom: 8px;
  }}
  ul {{
    margin-top: 4px;
    margin-bottom: 10px;
    {pad_side}: 18px;
  }}
  li {{
    margin-bottom: 5px;
  }}
  blockquote {{
    margin: 8px 0;
    {border_side}: 3px solid #6366f1;
    {pad_side}: 10px;
    color: #475569;
    background-color: #f8fafc;
    padding-top: 4px;
    padding-bottom: 4px;
  }}
  hr {{
    border: none;
    border-top: 1px solid #cbd5e1;
    margin: 12px 0;
  }}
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
    while more:
        device = writer.begin_page(mediabox)
        more, _ = story.place(where)
        story.draw(device)
        writer.end_page()

    writer.close()
    return buf.getvalue()