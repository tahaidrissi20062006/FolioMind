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
export async function exportAsPdf(
  title: string,
  markdownContent: string,
  lang: LangCode = 'en'
): Promise<void> {
  const cleanName = title.replace(/\.pdf$/i, '').trim() || 'FolioMind_Export';
  const filename = `${cleanName}.pdf`;

  const res = await apiFetch('/api/export/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      content: markdownContent,
      filename,
      language: lang,
    }),
  });

  if (!res.ok) {
    throw new Error('Failed to export PDF document');
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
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