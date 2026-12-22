import type { ChatMessage, FlashcardItem, LangCode, QuizItem } from '../types';

export interface ExportPdfOptions {
  modeLabel?: string;
  variant?: 'assistant' | 'general';
  messages?: ChatMessage[];
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildFullChatMarkdown(messages: ChatMessage[]): string {
  return messages
    .map((m) => {
      const heading = m.role === 'user' ? '### Question' : '### FolioMind AI';
      const meta =
        m.role === 'model' && (m.modelUsed || m.responseTime)
          ? `\n*${[m.modelUsed, m.responseTime].filter(Boolean).join(' • ')}*\n`
          : '\n';
      return `${heading}${meta}\n${m.text}`;
    })
    .join('\n\n---\n\n');
}

export function downloadMarkdownFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAsDocx(
  title: string,
  markdownContent: string,
  filename: string,
  lang: LangCode
): void {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const html = `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <pre style="white-space:pre-wrap;font-family:Segoe UI,Tahoma,Arial,sans-serif;">${escapeHtml(markdownContent)}</pre>
</body>
</html>`;
  const blob = new Blob(['\ufeff', html], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatInlineBiDi(raw: string): string {
  const escaped = escapeHtml(raw.trim())
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code dir="ltr" class="inline-code">$1</code>');

  return escaped.replace(
    /([A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9\s'’\-–.,:;()/%]{2,})/g,
    '<bdi dir="ltr">$1</bdi>'
  );
}

function markdownToPrintHtml(markdown: string): string {
  const blocks = markdown.split(/\n{2,}/);
  return blocks
    .map((block) => {
      const lines = block.split('\n').filter((l) => l.trim().length > 0);
      if (lines.length === 0) return '';

      if (lines.every((l) => /^[-*•]\s+/.test(l.trim()))) {
        const items = lines
          .map((l) => `<li>${formatInlineBiDi(l.trim().replace(/^[-*•]\s+/, ''))}</li>`)
          .join('');
        return `<ul class="md-list">${items}</ul>`;
      }

      return lines
        .map((l) => `<p class="md-p">${formatInlineBiDi(l)}</p>`)
        .join('');
    })
    .join('\n');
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
  const accent = variant === 'general' ? '#059669' : '#4f46e5';
  const accentSoft = variant === 'general' ? '#ecfdf5' : '#eef2ff';
  const accentBorder = variant === 'general' ? '#a7f3d0' : '#c7d2fe';
  const modeLabel =
    options?.modeLabel ??
    (variant === 'general' ? 'IA Générale • FolioMind' : 'Assistant • FolioMind');

  let bodyHtml = '';
  if (options?.messages && options.messages.length > 0) {
    bodyHtml = options.messages
      .map((msg) => {
        if (msg.role === 'user') {
          return `
            <section class="turn turn-user">
              <div class="turn-meta">
                <span class="badge badge-user">${isRtl ? 'السؤال' : 'Question'}</span>
              </div>
              <div class="turn-body user-text">${formatInlineBiDi(msg.text)}</div>
            </section>
          `;
        }
        const metaParts = [msg.modelUsed || 'FolioMind AI', msg.responseTime || ''].filter(Boolean);
        return `
          <section class="turn turn-ai">
            <div class="turn-meta">
              <span class="badge badge-ai">FolioMind AI</span>
              <span class="meta-sub" dir="ltr">${escapeHtml(metaParts.join(' • '))}</span>
            </div>
            <div class="turn-body ai-text">${markdownToPrintHtml(msg.text)}</div>
          </section>
        `;
      })
      .join('\n');
  } else {
    bodyHtml = `
      <section class="turn turn-ai">
        <div class="turn-body ai-text">${markdownToPrintHtml(markdownContent)}</div>
      </section>
    `;
  }

  const dateStr = new Date().toLocaleString(
    lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-MA' : 'en-US',
    { dateStyle: 'medium', timeStyle: 'short' }
  );

  const html = `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 18mm 16mm 20mm 16mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Segoe UI", "Tahoma", "Noto Naskh Arabic", "Cairo", Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      line-height: 1.65;
      font-size: 13.5px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .doc-header {
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #f8fafc;
      padding: 20px 24px;
      border-radius: 14px;
      border-bottom: 4px solid ${accent};
      margin-bottom: 20px;
    }
    .doc-kicker {
      display: inline-block;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 999px;
      background: rgba(255,255,255,0.12);
      color: #e2e8f0;
      margin-bottom: 10px;
    }
    .doc-title { margin: 0 0 6px; font-size: 20px; font-weight: 700; }
    .doc-date { font-size: 11.5px; color: #cbd5e1; }
    .turn {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 18px;
      margin-bottom: 14px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .turn-user { background: #f8fafc; border-inline-start: 4px solid #334155; }
    .turn-ai { background: #ffffff; border-inline-start: 4px solid ${accent}; }
    .turn-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .badge { font-size: 11px; font-weight: 700; padding: 2px 10px; border-radius: 999px; }
    .badge-user { background: #e2e8f0; color: #0f172a; }
    .badge-ai { background: ${accentSoft}; color: ${accent}; border: 1px solid ${accentBorder}; }
    .meta-sub { font-size: 11px; color: #64748b; }
    .user-text { font-weight: 600; color: #0f172a; }
    .md-p { margin: 0 0 8px; color: #1e293b; }
    .md-p:last-child { margin-bottom: 0; }
    .md-list { margin: 6px 0 10px; padding-inline-start: 20px; }
    .md-list li { margin-bottom: 6px; color: #1e293b; }
    .inline-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      padding: 1px 5px;
      border-radius: 5px;
      color: #0f172a;
    }
    .doc-footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid #e2e8f0;
      font-size: 11px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <header class="doc-header">
    <div class="doc-kicker">${escapeHtml(modeLabel)}</div>
    <h1 class="doc-title">${escapeHtml(title)}</h1>
    <div class="doc-date">${escapeHtml(dateStr)}</div>
  </header>
  <main>${bodyHtml}</main>
  <footer class="doc-footer">
    <span>FolioMind Research Workspace</span>
    <span dir="ltr">${escapeHtml(title)}</span>
  </footer>
  <script>
    window.onload = () => setTimeout(() => window.print(), 150);
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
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
  const lines: string[] = [
    `# ${title}`,
    '',
  ];

  if (quizQuestions.length > 0) {
    lines.push(
      isAr ? '## الاختبار التفاعلي' : isFr ? '## Quiz interactif' : '## Interactive Quiz',
      ''
    );

    quizQuestions.forEach((q, idx) => {
      lines.push(`### ${idx + 1}. ${q.question}`, '');
      q.options.forEach((opt, optIdx) => {
        const marker = optIdx === q.correct_index ? '- [x]' : '- [ ]';
        lines.push(`${marker} ${opt}`);
      });
      lines.push('');
      if (q.explanation) {
        const expLabel = isAr ? 'التعليل' : isFr ? 'Explication' : 'Explanation';
        lines.push(`> **${expLabel}:** ${q.explanation} (${sourceLabel}: ${q.page_number})`, '');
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
        `### ${idx + 1}. ${frontLabel}: ${card.front}`,
        `**${backLabel}:** ${card.back} *(${sourceLabel}: ${card.page_number})*`,
        ''
      );
    });
  }

  return lines.join('\n').trim();
}