import type { ChatMessage, FlashcardItem, LangCode, QuizItem } from '../types';
import { apiFetch } from '../services/api';

export function downloadMarkdownFile(filename: string, content: string) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportAsDocx(
  title: string,
  content: string,
  filename: string,
  lang: LangCode
) {
  try {
    const res = await apiFetch('/api/export/docx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content, filename }),
    });
    if (!res.ok) {
      throw new Error('DOCX export failed');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.endsWith('.docx') ? filename : `${filename}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('DOCX export error:', err);
    alert(lang === 'ar' ? 'تعذّر تصدير ملف Word.' : 'Failed to export Word (.docx) file.');
  }
}

export function exportAsPdf(title: string, markdownContent: string, lang: LangCode) {
  const isArabic = /[\u0600-\u06FF]/.test(markdownContent);
  const escapeHtml = (str: string) =>
    str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const htmlBody = escapeHtml(markdownContent)
    .replace(/^### (.*)$/gm, '<h3>$1</h3>')
    .replace(/^## (.*)$/gm, '<h2>$1</h2>')
    .replace(/^# (.*)$/gm, '<h1>$1</h1>')
    .replace(/^---$/gm, '<hr />')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/^[-*•]\s+(.*)$/gm, '<li>$1</li>')
    .replace(/\n/g, '<br />');

  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (!printWindow) {
    alert(
      lang === 'ar'
        ? 'يرجى السماح بالنوافذ المنبثقة لتصدير PDF.'
        : 'Please allow pop-ups to export PDF.'
    );
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html dir="${isArabic ? 'rtl' : 'ltr'}" lang="${isArabic ? 'ar' : 'en'}">
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(title)}</title>
      <style>
        body {
          font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
          line-height: 1.75;
          color: #1e293b;
          max-width: 800px;
          margin: 32px auto;
          padding: 0 24px;
          font-size: 14px;
        }
        h1 { font-size: 20px; border-bottom: 2px solid #4f46e5; padding-bottom: 8px; color: #0f172a; }
        h2 { font-size: 17px; color: #312e81; margin-top: 22px; }
        h3 { font-size: 15px; color: #0369a1; margin-top: 16px; }
        hr { border: none; border-top: 1px solid #cbd5e1; margin: 18px 0; }
        li { margin-bottom: 6px; }
        strong { color: #0f172a; }
        @media print { body { margin: 16px; } }
      </style>
    </head>
    <body>
      <h1>${escapeHtml(title)}</h1>
      <div>${htmlBody}</div>
      <script>
        window.onload = () => { window.print(); };
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
}

export function buildFullChatMarkdown(messages: ChatMessage[]): string {
  return messages
    .map((m) =>
      m.role === 'user'
        ? `### 👤 السؤال / Question\n${m.text}`
        : `### 🤖 FolioMind AI\n${m.text}`
    )
    .join('\n\n---\n\n');
}

export function buildStudyKitMarkdown(
  title: string,
  lang: LangCode,
  sourceRef: string,
  quizQuestions: QuizItem[],
  flashcards: FlashcardItem[]
): string {
  let md = `# ${title} — ${lang === 'ar' ? 'الاختبار والبطاقات التعليمية' : 'Quiz & Flashcards'}\n\n`;

  if (quizQuestions.length > 0) {
    md += `## ${lang === 'ar' ? 'أولاً: الاختبار التفاعلي' : '1. Interactive Quiz'}\n\n`;
    quizQuestions.forEach((q, idx) => {
      md += `**${idx + 1}. ${q.question}**\n`;
      q.options.forEach((opt, oIdx) => {
        const mark = oIdx === q.correct_index ? '✅' : '▫️';
        md += `- ${mark} ${opt}\n`;
      });
      md += `> ${lang === 'ar' ? 'التعليل' : 'Explanation'}: ${q.explanation} (${sourceRef} ${q.page_number})\n\n`;
    });
  }

  if (flashcards.length > 0) {
    md += `---\n\n## ${lang === 'ar' ? 'ثانياً: البطاقات التعليمية' : '2. Flashcards'}\n\n`;
    flashcards.forEach((c, idx) => {
      md += `### ${idx + 1}. ${c.front}\n${c.back} (${sourceRef} ${c.page_number})\n\n`;
    });
  }

  return md;
}