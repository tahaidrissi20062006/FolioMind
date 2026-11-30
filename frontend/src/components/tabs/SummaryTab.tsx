import { Download, FileText, Loader2, Sparkles } from 'lucide-react';
import type { DocumentItem, LangCode } from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import { RichMarkdown } from '../common/RichMarkdown';
import { downloadMarkdownFile, exportAsDocx, exportAsPdf } from '../../utils/exportUtils';

interface SummaryTabProps {
  t: TranslationSchema;
  lang: LangCode;
  selectedDoc: DocumentItem;
  isGeneratingSummary: boolean;
  findDocByTitle: (rawTitle: string) => DocumentItem | undefined;
  onRegenerateSummary: () => void;
  onJumpToPage: (page: number) => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
}

export function SummaryTab({
  t,
  lang,
  selectedDoc,
  isGeneratingSummary,
  findDocByTitle,
  onRegenerateSummary,
  onJumpToPage,
  onJumpToDocumentAndPage,
}: SummaryTabProps) {
  const cleanName = selectedDoc.title.replace(/\.pdf$/i, '');

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-dot-grid">
      <div
        dir="auto"
        className="leading-relaxed text-sm text-slate-200 bg-[#0E111B]/90 p-6 rounded-2xl border border-white/[0.08] shadow-xl"
      >
        <div className="flex flex-wrap justify-end gap-2 mb-4 pb-3 border-b border-white/[0.07]">
          <button
            onClick={onRegenerateSummary}
            disabled={isGeneratingSummary}
            className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 border border-emerald-500/30 text-emerald-300 hover:text-white transition cursor-pointer"
          >
            {isGeneratingSummary ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {isGeneratingSummary
                ? lang === 'ar'
                  ? 'جاري التوليد...'
                  : 'Generating...'
                : lang === 'ar'
                ? 'توليد / تحديث الملخص'
                : 'Generate / Refresh Brief'}
            </span>
          </button>
          {selectedDoc.summary && (
            <>
              <button
                onClick={() =>
                  downloadMarkdownFile(`${cleanName}-summary.md`, selectedDoc.summary || '')
                }
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 hover:text-white transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.md</span>
              </button>
              <button
                onClick={() =>
                  exportAsDocx(
                    `${selectedDoc.title} - Executive Brief`,
                    selectedDoc.summary || '',
                    `${cleanName}-summary.docx`,
                    lang
                  )
                }
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Word</span>
              </button>
              <button
                onClick={() =>
                  exportAsPdf(`${selectedDoc.title} - Summary`, selectedDoc.summary || '', lang)
                }
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </>
          )}
        </div>
        {selectedDoc.summary ? (
          <RichMarkdown
            text={selectedDoc.summary}
            t={t}
            findDocByTitle={findDocByTitle}
            onJumpToPage={onJumpToPage}
            onJumpToDocumentAndPage={onJumpToDocumentAndPage}
          />
        ) : (
          t.noSummary
        )}
      </div>
    </div>
  );
}