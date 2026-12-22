import { Download, FileText, Layers, Loader2, Sparkles } from 'lucide-react';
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

  const generateLabel = isGeneratingSummary
    ? lang === 'ar'
      ? 'جاري التوليد...'
      : lang === 'fr'
        ? 'Génération...'
        : 'Generating...'
    : lang === 'ar'
      ? 'توليد / تحديث الملخص'
      : lang === 'fr'
        ? 'Générer / Actualiser'
        : 'Generate / Refresh Brief';

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent">
      {/* Slim Header Bar */}
      <div className="p-4 border-b border-white/[0.06] bg-[#13151A]/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-sky-500/12 border border-sky-400/20 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4 text-sky-300" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold text-[#ECEEF2] truncate" dir="auto">
              {selectedDoc.title}
            </h3>
            <p className="text-[11px] text-[#7E8594]">
              {selectedDoc.total_pages} {t.pages}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onRegenerateSummary}
            disabled={isGeneratingSummary}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full bg-sky-400/90 hover:bg-sky-300 disabled:opacity-45 text-[#0B0C0F] transition cursor-pointer"
          >
            {isGeneratingSummary ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{generateLabel}</span>
          </button>

          {selectedDoc.summary && (
            <>
              <button
                type="button"
                onClick={() =>
                  downloadMarkdownFile(`${cleanName}-summary.md`, selectedDoc.summary || '')
                }
                className="inline-flex items-center gap-1 text-[10.5px] px-2.5 py-1.5 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <Download className="w-3 h-3 text-cyan-300" />
                <span>.md</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportAsDocx(
                    `${selectedDoc.title} - Executive Brief`,
                    selectedDoc.summary || '',
                    `${cleanName}-summary.docx`,
                    lang
                  )
                }
                className="inline-flex items-center gap-1 text-[10.5px] px-2.5 py-1.5 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-sky-300" />
                <span>Word</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportAsPdf(
                    `${selectedDoc.title} - Summary`,
                    selectedDoc.summary || '',
                    lang
                  )
                }
                className="inline-flex items-center gap-1 text-[10.5px] px-2.5 py-1.5 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-indigo-300" />
                <span>PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Editorial Brief Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-7">
        {selectedDoc.summary ? (
          <div
            dir="auto"
            className="max-w-[74ch] mx-auto leading-[1.85] text-[14px] text-[#DCE0E8] pb-8"
          >
            <RichMarkdown
              text={selectedDoc.summary}
              t={t}
              findDocByTitle={findDocByTitle}
              onJumpToPage={onJumpToPage}
              onJumpToDocumentAndPage={onJumpToDocumentAndPage}
            />
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/12 border border-sky-400/20 flex items-center justify-center mb-3.5">
              <Layers className="w-6 h-6 text-sky-300" />
            </div>
            <p className="text-xs text-[#7E8594] max-w-md mb-4 leading-relaxed">
              {t.noSummary}
            </p>
            <button
              type="button"
              onClick={onRegenerateSummary}
              disabled={isGeneratingSummary}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#ECEEF2] hover:bg-white disabled:opacity-45 text-[#0B0C0F] text-xs font-semibold transition cursor-pointer"
            >
              {isGeneratingSummary ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{generateLabel}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
