import type { ChatMessage, FlashcardItem, LangCode, QuizItem } from '../types';

export interface ExportPdfOptions {
  modeLabel?: string;
  variant?: 'assistant' | 'general';
  messages?: ChatMessage[];
}

function decodeHtmlEntities(input: string): string {
  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = input;
    return textarea.value;
  }
  return input
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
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
  let text = decodeHtmlEntities(input || '');
  text = text.replace(/<\/?[^>]+>/g, '');
  text = text.replace(/\b(strong|code|bdi)\s*>/gi, '');
  return text.replace(/\r\n/g, '\n').trim();
}

function formatInlineMarkdown(raw: string): string {
  const cleaned = sanitizePlainText(raw);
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

function markdownToCleanHtml(markdown: string): string {
  const normalized = sanitizePlainText(markdown);
  const blocks = normalized.split(/\n{2,}/);

  return blocks
    .map((block) => {
      const lines = block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length === 0) return '';

      if (lines.every((l) => /^(\*{3,}|-{3,}|_{3,})$/.test(l))) {
        return '<hr class="md-hr" />';
      }

      if (lines.length === 1 && /^#{1,3}\s+/.test(lines[0])) {
        const level = lines[0].match(/^(#{1,3})\s+/)?.[1].length ?? 2;
        const content = lines[0].replace(/^#{1,3}\s+/, '');
        const tag = level === 1 ? 'h3' : level === 2 ? 'h4' : 'h5';
        return `<${tag} class="md-heading">${formatInlineMarkdown(content)}</${tag}>`;
      }

      if (lines.every((l) => /^>\s?/.test(l))) {
        const quoteBody = lines
          .map((l) => formatInlineMarkdown(l.replace(/^>\s?/, '')))
          .join('<br />');
        return `<blockquote class="md-quote">${quoteBody}</blockquote>`;
      }

      if (lines.every((l) => /^[-*•]\s+/.test(l))) {
        const items = lines
          .map((l) => `<li>${formatInlineMarkdown(l.replace(/^[-*•]\s+/, ''))}</li>`)
          .join('');
        return `<ul class="md-list">${items}</ul>`;
      }

      return lines
        .map((line) => {
          if (/^[-*•]\s+/.test(line)) {
            return `<div class="md-bullet">• ${formatInlineMarkdown(
              line.replace(/^[-*•]\s+/, '')
            )}</div>`;
          }
          return `<p class="md-p">${formatInlineMarkdown(line)}</p>`;
        })
        .join('');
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
  const isAr = lang === 'ar';
  const isFr = lang === 'fr';
  const lines: string[] = [`# ${sanitizePlainText(title)}`, ''];

  if (quizQuestions.length > 0) {
    lines.push(
      isAr ? '## الاختبار التفاعلي' : isFr ? '## Quiz interactif' : '## Interactive Quiz',
      ''
    );

    quizQuestions.forEach((q, idx) => {
      lines.push(`### ${idx + 1}. ${sanitizePlainText(q.question)}`, '');
      q.options.forEach((opt, optIdx) => {
        const marker = optIdx === q.correct_index ? '- [x]' : '- [ ]';
        lines.push(`${marker} ${sanitizePlainText(opt)}`);
      });
      lines.push('');
      if (q.explanation) {
        const expLabel = isAr ? 'التعليل' : isFr ? 'Explication' : 'Explanation';
        lines.push(
          `> **${expLabel}:** ${sanitizePlainText(q.explanation)} (${sourceLabel}: ${q.page_number})`,
          ''
        );
      }
    });
  }

  if (flashcards.length > 0) {
    lines.push(
      isAr ? '## البطاقات التعليمية' : isFr ? '## Flashcards' : '## Flashcards',
      ''
    );

    flashcards.forEach((card, idx) => {
      const frontLabel = isAr ? 'الوجه' : isFr ? 'Recto' : 'Front';
      const backLabel = isAr ? 'الظهر' : isFr ? 'Verso' : 'Back';
      lines.push(
        `### ${idx + 1}. ${frontLabel}: ${sanitizePlainText(card.front)}`,
        `**${backLabel}:** ${sanitizePlainText(card.back)} *(${sourceLabel}: ${card.page_number})*`,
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
      const sourcesLine =
        msg.role === 'model' && msg.sources && msg.sources.length > 0
          ? `\n\nSources: ${msg.sources
              .map((s) => `${sanitizePlainText(s.document_title || 'Document')} (p. ${s.page_number})`)
              .join(', ')}`
          : '';
      return `${heading}${metaLine}\n${sanitizePlainText(msg.text)}${sourcesLine}`;
    })
    .join('\n\n---\n\n');
}

export function downloadMarkdownFile(filename: string, content: string): void {
  const safeName = filename.endsWith('.md') ? filename : `${filename}.md`;
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function exportAsDocx(
  title: string,
  markdownContent: string,
  filename: string,
  lang: LangCode
): void {
  const isRtl = lang === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
  const safeTitle = sanitizePlainText(title) || 'FolioMind Export';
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
    ul { margin: 6pt 0 10pt; }
    blockquote { border-inline-start: 3pt solid #10b981; padding-inline-start: 10pt; color: #334155; }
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
  link.download = filename.endsWith('.docx') ? filename.replace(/\.docx$/i, '.doc') : filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function exportAsPdf(
  title: string,
  markdownContent: string,
  lang: LangCode,
  options?: ExportPdfOptions
): void {
  const isRtl = lang === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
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

  const safeTitle = sanitizePlainText(title) || 'FolioMind Export';
  const modeLabel = sanitizePlainText(
    options?.modeLabel ??
      (variant === 'general' ? 'IA Générale • FolioMind' : 'Assistant • FolioMind')
  );

  const turnsHtml =
    options?.messages && options.messages.length > 0
      ? options.messages
          .map((msg) => {
            if (msg.role === 'user') {
              return `
                <article class="turn turn-user">
                  <div class="turn-head">
                    <span class="badge badge-user">${isRtl ? 'السؤال' : 'Question'}</span>
                  </div>
                  <div class="turn-content user-text">${formatInlineMarkdown(msg.text)}</div>
                </article>
              `;
            }

            const meta = [
              msg.modelUsed ? sanitizePlainText(msg.modelUsed) : 'FolioMind AI',
              msg.responseTime ? sanitizePlainText(msg.responseTime) : '',
            ]
              .filter(Boolean)
              .join(' • ');

            return `
              <article class="turn turn-ai">
                <div class="turn-head">
                  <span class="badge badge-ai">FolioMind AI</span>
                  <span class="meta" dir="ltr">${escapeHtml(meta)}</span>
                </div>
                <div class="turn-content">${markdownToCleanHtml(msg.text)}</div>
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
      break-inside: avoid;
      page-break-inside: avoid;
      box-shadow: 0 4px 14px -8px rgba(15, 23, 42, 0.16);
    }
    .turn-user {
      background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
      border: 1px solid #fcd34d;
      border-inline-start: 5px solid #f59e0b;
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
    .md-p, .md-bullet {
      margin: 0 0 8px;
      color: #1e293b;
    }
    .md-p:last-child, .md-bullet:last-child {
      margin-bottom: 0;
    }
    .md-heading {
      margin: 12px 0 6px;
      color: ${theme.accent};
      font-weight: 800;
    }
    .md-list {
      margin: 6px 0 10px;
      padding-inline-start: 22px;
    }
    .md-list li {
      margin-bottom: 6px;
      color: #1e293b;
    }
    .md-list li::marker {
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
    <span>FolioMind Research Workspace</span>
    <span dir="ltr">${escapeHtml(safeTitle)}</span>
  </footer>
  <script>
    window.onload = () => setTimeout(() => window.print(), 200);
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=920,height=720');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}