import type { ChatMessage, FlashcardItem, LangCode, QuizItem } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { dedupeSources } from './textUtils';

export interface ExportPdfOptions {
  modeLabel?: string;
  variant?: 'assistant' | 'general';
  messages?: ChatMessage[];
}

const TABLE_SEP_RE = /^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?$/;
const STRAY_HTML_TAG_RE = /<\/?(?:strong|em|code|bdi|span|div|p|br|h[1-6]|ul|ol|li)\b[^>]*>/gi;
const STRAY_TAG_FRAGMENT_RE = /\b(?:strong|code|bdi)\s*>/gi;

function sanitizeFilename(name: string): string {
  return (name || 'FolioMind-Export').replace(/[<>:"/\\|?*\x00-\x1f]+/g, '_').trim() || 'FolioMind-Export';
}

function sanitizeProseText(input: string): string {
  const raw = (input || '').replace(/\r\n/g, '\n');
  const parts = raw.split(/(`[^`]+`)/g);
  return parts
    .map((part) => {
      if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
        return part;
      }
      return part
        .replace(STRAY_HTML_TAG_RE, '')
        .replace(STRAY_TAG_FRAGMENT_RE, '');
    })
    .join('')
    .trim();
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizePlainText(input: string): string {
  const segments = (input || '').replace(/\r\n/g, '\n').split(/(```[\s\S]*?```)/g);
  return segments
    .map((seg) => {
      if (seg.startsWith('```') && seg.endsWith('```') && seg.length >= 6) {
        return seg;
      }
      return sanitizeProseText(seg);
    })
    .join('')
    .trim();
}

function splitTableCells(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function formatInlineMarkdown(raw: string): string {
  const cleaned = sanitizeProseText(raw);
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  const parts = cleaned.split(tokenRegex).filter(Boolean);

  return parts
    .map((part) => {
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        return `<strong>${escapeHtml(part.slice(2, -2))}</strong>`;
      }
      if (/^`[^`]+`$/.test(part)) {
        return `<code dir="ltr" class="inline-code">${escapeHtml(part.slice(1, -1))}</code>`;
      }
      if (/^\*[^*\n]+\*$/.test(part)) {
        return `<em>${escapeHtml(part.slice(1, -1))}</em>`;
      }
      return escapeHtml(part);
    })
    .join('');
}

function markdownSegmentToHtml(segment: string): string {
  const lines = segment.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^(\*{3,}|-{3,}|_{3,})$/.test(trimmed)) {
      htmlParts.push('<hr class="md-hr" />');
      i += 1;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const tag = level === 1 ? 'h3' : level === 2 ? 'h4' : 'h5';
      htmlParts.push(
        `<${tag} class="md-heading" dir="auto">${formatInlineMarkdown(headingMatch[2])}</${tag}>`
      );
      i += 1;
      continue;
    }

    if (trimmed.includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1].trim())) {
      const headers = splitTableCells(trimmed);
      const bodyRows: string[][] = [];
      let j = i + 2;
      while (j < lines.length && lines[j].trim().includes('|')) {
        bodyRows.push(splitTableCells(lines[j]));
        j += 1;
      }
      const headHtml = headers.map((h) => `<th>${formatInlineMarkdown(h)}</th>`).join('');
      const bodyHtml = bodyRows
        .map(
          (row) =>
            `<tr>${headers
              .map((_, cIdx) => `<td>${formatInlineMarkdown(row[cIdx] || '')}</td>`)
              .join('')}</tr>`
        )
        .join('');
      htmlParts.push(
        `<table class="md-table"><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`
      );
      i = j;
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(formatInlineMarkdown(lines[i].trim().replace(/^>\s?/, '')));
        i += 1;
      }
      htmlParts.push(`<blockquote class="md-quote" dir="auto">${quoteLines.join('<br />')}</blockquote>`);
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInlineMarkdown(lines[i].trim().replace(/^[-*•]\s+/, ''))}</li>`);
        i += 1;
      }
      htmlParts.push(`<ul class="md-list" dir="auto">${items.join('')}</ul>`);
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInlineMarkdown(lines[i].trim().replace(/^\d+[.)]\s+/, ''))}</li>`);
        i += 1;
      }
      htmlParts.push(`<ol class="md-ol" dir="auto">${items.join('')}</ol>`);
      continue;
    }

    htmlParts.push(`<p class="md-p" dir="auto">${formatInlineMarkdown(trimmed)}</p>`);
    i += 1;
  }

  return htmlParts.join('\n');
}

function markdownToCleanHtml(markdown: string): string {
  const segments = (markdown || '').replace(/\r\n/g, '\n').split(/(```[\s\S]*?```)/g);

  return segments
    .map((segment) => {
      if (segment.startsWith('```') && segment.endsWith('```') && segment.length >= 6) {
        const lines = segment.slice(3, -3).split('\n');
        let langTag = '';
        let codeBody = '';

        if (lines.length === 1) {
          codeBody = lines[0];
        } else {
          const first = lines[0]?.trim() || '';
          const hasLang = /^[a-zA-Z0-9_+#.-]{1,20}$/.test(first);
          langTag = hasLang ? first : '';
          codeBody = (hasLang ? lines.slice(1) : lines).join('\n');
        }

        const langBadge = langTag
          ? `<div class="md-code-lang">${escapeHtml(langTag)}</div>`
          : '';
        return `<div class="md-code-wrap" dir="ltr">${langBadge}<pre class="md-code"><code>${escapeHtml(
          codeBody
        )}</code></pre></div>`;
      }

      return markdownSegmentToHtml(segment);
    })
    .join('\n');
}

export function buildStudyKitMarkdown(
  title: string,
  lang: LangCode,
  sourceLabel: string,
  quizQuestions: QuizItem[],
  flashcards: FlashcardItem[]
): string {
  const labels = TRANSLATIONS[lang].exportPdf;
  const lines: string[] = [`# ${sanitizePlainText(title)}`, ''];

  if (quizQuestions.length > 0) {
    lines.push(`## ${labels.quizTitle}`, '');

    quizQuestions.forEach((q, idx) => {
      lines.push(`### ${idx + 1}. ${sanitizePlainText(q.question)}`, '');
      q.options.forEach((opt, optIdx) => {
        const marker = optIdx === q.correct_index ? '- [x]' : '- [ ]';
        lines.push(`${marker} ${sanitizePlainText(opt)}`);
      });
      lines.push('');
      if (q.explanation) {
        lines.push(
          `> **${labels.explanationLabel}:** ${sanitizePlainText(q.explanation)} (${sourceLabel} ${q.page_number})`,
          ''
        );
      }
    });
  }

  if (flashcards.length > 0) {
    lines.push(`## ${labels.flashcardsTitle}`, '');

    flashcards.forEach((card, idx) => {
      lines.push(
        `### ${idx + 1}. ${labels.frontLabel}: ${sanitizePlainText(card.front)}`,
        `**${labels.backLabel}:** ${sanitizePlainText(card.back)} *(${sourceLabel} ${card.page_number})*`,
        ''
      );
    });
  }

  return lines.join('\n').trim();
}

export function buildFullChatMarkdown(messages: ChatMessage[]): string {
  return messages
    .map((msg) => {
      const heading = msg.role === 'user' ? '### Question' : '### FolioMind AI';
      const metaParts =
        msg.role === 'model'
          ? [msg.modelUsed, msg.responseTime].filter(Boolean).join(' • ')
          : '';
      const metaLine = metaParts ? `\n*${sanitizePlainText(metaParts)}*\n` : '\n';
      const groupedSources = msg.role === 'model' ? dedupeSources(msg.sources, 8) : [];
      const sourcesLine =
        groupedSources.length > 0
          ? `\n\nSources: ${groupedSources
              .map(
                (s) =>
                  `${sanitizePlainText(s.document_title || 'Document')} (p. ${s.page_number})`
              )
              .join(', ')}`
          : '';
      return `${heading}${metaLine}\n${sanitizePlainText(msg.text)}${sourcesLine}`;
    })
    .join('\n\n---\n\n');
}

export function downloadMarkdownFile(filename: string, content: string): void {
  const cleaned = sanitizeFilename(filename);
  const safeName = /\.md$/i.test(cleaned) ? cleaned : `${cleaned}.md`;
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAsDocx(
  title: string,
  markdownContent: string,
  filename: string,
  lang: LangCode
): void {
  const t = TRANSLATIONS[lang];
  const dir = t.dir;
  const safeTitle = sanitizePlainText(title) || t.exportPdf.defaultTitle;
  const bodyHtml = markdownToCleanHtml(markdownContent);

  const docHtml = `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(safeTitle)}</title>
  <style>
    body {
      font-family: "Segoe UI", "Tahoma", "Noto Sans Arabic", "Cairo", Arial, sans-serif;
      color: #0f172a;
      font-size: 12pt;
      line-height: 1.65;
      direction: ${dir};
    }
    h1 { font-size: 18pt; color: #4338ca; margin-bottom: 12pt; }
    h3, h4, h5 { color: #0f172a; margin: 12pt 0 6pt; }
    p { margin: 0 0 8pt; }
    ul, ol { margin: 6pt 0 10pt; }
    blockquote { border-inline-start: 3pt solid #10b981; padding-inline-start: 10pt; color: #334155; }
    table { width: 100%; border-collapse: collapse; margin: 10pt 0; font-size: 10.5pt; }
    th, td { border: 1pt solid #cbd5e1; padding: 5pt 8pt; text-align: start; }
    th { background: #eef2ff; color: #1e293b; }
    pre { background: #0f172a; color: #e2e8f0; padding: 8pt; font-family: Consolas, monospace; font-size: 9.5pt; }
    code, .inline-code { font-family: Consolas, monospace; background: #eef2ff; color: #3730a3; padding: 1pt 4pt; }
  </style>
</head>
<body>
  <h1>${escapeHtml(safeTitle)}</h1>
  ${bodyHtml}
</body>
</html>`;

  const blob = new Blob(['\ufeff', docHtml], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const cleanedBase = sanitizeFilename(filename).replace(/\.docx$/i, '');
  link.download = /\.doc$/i.test(cleanedBase) ? cleanedBase : `${cleanedBase}.doc`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAsPdf(
  title: string,
  markdownContent: string,
  lang: LangCode,
  options?: ExportPdfOptions
): void {
  const t = TRANSLATIONS[lang];
  const labels = t.exportPdf;
  const dir = t.dir;
  const variant = options?.variant ?? 'general';

  const theme =
    variant === 'general'
      ? {
          heroBg: 'linear-gradient(135deg, #065f46 0%, #0284c7 55%, #4f46e5 100%)',
          accent: '#10b981',
          secondary: '#06b6d4',
          softBg: '#ecfdf5',
          softBorder: '#34d399',
          badgeBg: 'linear-gradient(135deg, #10b981 0%, #06b6d4 100%)',
        }
      : {
          heroBg: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #ec4899 100%)',
          accent: '#6366f1',
          secondary: '#ec4899',
          softBg: '#eef2ff',
          softBorder: '#818cf8',
          badgeBg: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
        };

  const safeTitle = sanitizePlainText(title) || labels.defaultTitle;
  const modeLabel = sanitizePlainText(
    options?.modeLabel ??
      (variant === 'general' ? labels.generalModeLabel : labels.assistantModeLabel)
  );

  const turnsHtml =
    options?.messages && options.messages.length > 0
      ? options.messages
          .map((msg) => {
            if (msg.role === 'user') {
              return `
                <article class="turn turn-user">
                  <div class="turn-head">
                    <span class="badge badge-user">${escapeHtml(labels.questionLabel)}</span>
                  </div>
                  <div class="turn-content user-text" dir="auto">${markdownToCleanHtml(msg.text)}</div>
                </article>
              `;
            }

            const meta = [
              msg.modelUsed ? sanitizePlainText(msg.modelUsed) : labels.assistantLabel,
              msg.responseTime ? sanitizePlainText(msg.responseTime) : '',
            ]
              .filter(Boolean)
              .join(' • ');

            const uniqueSources = dedupeSources(msg.sources, 6);
            const sourcesHtml =
              uniqueSources.length > 0
                ? `<div class="sources-row">
                    <span class="sources-label">${escapeHtml(labels.sourcesLabel)}:</span>
                    ${uniqueSources
                      .map((src) => {
                        const docName = src.document_title
                          ? sanitizePlainText(src.document_title.replace(/\.pdf$/i, ''))
                          : '';
                        const chipText = docName
                          ? `${docName} • ${t.sourceRef} ${src.page_number}`
                          : `${t.sourceRef} ${src.page_number}`;
                        return `<span class="source-chip">${escapeHtml(chipText)}</span>`;
                      })
                      .join('')}
                  </div>`
                : '';

            return `
              <article class="turn turn-ai">
                <div class="turn-head">
                  <span class="badge badge-ai">${escapeHtml(labels.assistantLabel)}</span>
                  <span class="meta" dir="ltr">${escapeHtml(meta)}</span>
                </div>
                <div class="turn-content">${markdownToCleanHtml(msg.text)}</div>
                ${sourcesHtml}
              </article>
            `;
          })
          .join('\n')
      : `
        <article class="turn turn-ai">
          <div class="turn-content">${markdownToCleanHtml(markdownContent)}</div>
        </article>
      `;

  const dateStr = new Date().toLocaleString(
    lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-MA' : 'en-US',
    { dateStyle: 'medium', timeStyle: 'short' }
  );

  const html = `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(safeTitle)}</title>
  <style>
    @page {
      size: A4;
      margin: 15mm 14mm 17mm 14mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Segoe UI", "Tahoma", "Noto Sans Arabic", "Cairo", Arial, sans-serif;
      color: #0f172a;
      background: #f8fafc;
      font-size: 13px;
      line-height: 1.7;
      unicode-bidi: plaintext;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      background: ${theme.heroBg};
      color: #ffffff;
      padding: 20px 24px;
      border-radius: 16px;
      margin-bottom: 18px;
      box-shadow: 0 10px 25px -10px rgba(79, 70, 229, 0.45);
    }
    .kicker {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 12px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.22);
      border: 1px solid rgba(255, 255, 255, 0.35);
      margin-bottom: 8px;
    }
    .title {
      margin: 0 0 5px;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .date {
      font-size: 11.5px;
      color: rgba(255, 255, 255, 0.88);
    }
    .turn {
      border-radius: 14px;
      padding: 15px 18px;
      margin-bottom: 14px;
      box-shadow: 0 4px 14px -8px rgba(15, 23, 42, 0.16);
    }
    .turn-user {
      background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
      border: 1px solid #fcd34d;
      border-inline-start: 5px solid #f59e0b;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .turn-ai {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-inline-start: 5px solid ${theme.accent};
    }
    .turn-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
      break-after: avoid;
    }
    .badge {
      font-size: 11px;
      font-weight: 700;
      padding: 3px 11px;
      border-radius: 999px;
    }
    .badge-user {
      background: #f59e0b;
      color: #ffffff;
    }
    .badge-ai {
      background: ${theme.badgeBg};
      color: #ffffff;
    }
    .meta {
      font-size: 11px;
      color: #475569;
      background: #f1f5f9;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .turn-content {
      unicode-bidi: plaintext;
    }
    .user-text {
      font-weight: 700;
      color: #78350f;
    }
    .md-p {
      margin: 0 0 8px;
      color: #1e293b;
    }
    .md-p:last-child {
      margin-bottom: 0;
    }
    .md-heading {
      margin: 12px 0 6px;
      color: ${theme.accent};
      font-weight: 800;
      break-after: avoid;
    }
    .md-list, .md-ol {
      margin: 6px 0 10px;
      padding-inline-start: 22px;
    }
    .md-list li, .md-ol li {
      margin-bottom: 6px;
      color: #1e293b;
    }
    .md-list li::marker, .md-ol li::marker {
      color: ${theme.secondary};
      font-weight: 700;
    }
    .md-quote {
      margin: 8px 0;
      padding: 10px 14px;
      border-radius: 10px;
      background: ${theme.softBg};
      border: 1px solid ${theme.softBorder};
      border-inline-start: 4px solid ${theme.accent};
      color: #0f172a;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .md-table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0;
      font-size: 11.5px;
    }
    .md-table th, .md-table td {
      border: 1px solid #cbd5e1;
      padding: 6px 9px;
      text-align: start;
      vertical-align: top;
    }
    .md-table th {
      background: ${theme.softBg};
      color: #0f172a;
      font-weight: 700;
    }
    .md-code-wrap {
      margin: 10px 0;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid #334155;
      background: #0f172a;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .md-code-lang {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #94a3b8;
      background: #1e293b;
      padding: 4px 12px;
      border-bottom: 1px solid #334155;
    }
    .md-code {
      margin: 0;
      padding: 11px 13px;
      color: #e2e8f0;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      line-height: 1.55;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .md-hr {
      border: 0;
      height: 2px;
      background: linear-gradient(90deg, ${theme.accent}, ${theme.secondary}, transparent);
      margin: 14px 0;
      border-radius: 999px;
    }
    .inline-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11.5px;
      background: #eef2ff;
      color: #3730a3;
      border: 1px solid #c7d2fe;
      padding: 1px 6px;
      border-radius: 6px;
    }
    .sources-row {
      margin-top: 12px;
      padding-top: 9px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .sources-label {
      font-size: 10.5px;
      font-weight: 700;
      color: #475569;
    }
    .source-chip {
      font-size: 10.5px;
      font-weight: 600;
      color: #3730a3;
      background: ${theme.softBg};
      border: 1px solid ${theme.softBorder};
      padding: 2px 9px;
      border-radius: 999px;
    }
    .footer {
      margin-top: 20px;
      padding: 10px 14px;
      border-radius: 12px;
      background: linear-gradient(135deg, #f1f5f9 0%, #e0e7ff 100%);
      color: #334155;
      font-size: 11px;
      font-weight: 600;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <header class="header">
    <div class="kicker">${escapeHtml(modeLabel)}</div>
    <h1 class="title">${escapeHtml(safeTitle)}</h1>
    <div class="date">${escapeHtml(dateStr)}</div>
  </header>
  <main>${turnsHtml}</main>
  <footer class="footer">
    <span>${escapeHtml(labels.footerText)}</span>
    <span dir="ltr">${escapeHtml(safeTitle)}</span>
  </footer>
  <script>
    (function () {
      const go = () => setTimeout(() => { window.focus(); window.print(); }, 200);
      const run = () => {
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(go).catch(go);
        } else {
          go();
        }
      };
      if (document.readyState === 'complete') {
        run();
      } else {
        window.addEventListener('load', run, { once: true });
      }
    })();
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=920,height=720');
  if (!win) {
    alert(labels.popupBlocked);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}