import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { ChatMessage, DocumentItem, LangCode, SearchScope } from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import { RichMarkdown } from '../common/RichMarkdown';
import { GeneralAiGlyph } from '../common/GeneralAiGlyph';
import { downloadMarkdownFile, exportAsDocx, exportAsPdf } from '../../utils/exportUtils';
import { dedupeSources, detectTextDir } from '../../utils/textUtils';

interface MessageBubbleProps {
  msg: ChatMessage;
  index: number;
  isLast: boolean;
  isStreaming: boolean;
  elapsedSeconds: number;
  copiedIndex: number | null;
  lang: LangCode;
  t: TranslationSchema;
  selectedDoc: DocumentItem | null;
  searchScope?: SearchScope;
  findDocByTitle: (rawTitle: string) => DocumentItem | undefined;
  onCopyText: (text: string, idx: number) => void;
  onRetryMessage: (idx: number) => void;
  onJumpToPage: (page: number) => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
  onSubmitFollowUp: (question: string) => void;
}

export function MessageBubble({
  msg,
  index,
  isLast,
  isStreaming,
  elapsedSeconds,
  copiedIndex,
  lang,
  t,
  selectedDoc,
  searchScope,
  findDocByTitle,
  onCopyText,
  onRetryMessage,
  onJumpToPage,
  onJumpToDocumentAndPage,
  onSubmitFollowUp,
}: MessageBubbleProps) {
  const isGeneralMode = searchScope === 'general' || !selectedDoc;
  const docTitle = selectedDoc?.title || t.scopeGeneral;
  const cleanName = (selectedDoc?.title || 'FolioMind-AI').replace(/\.pdf$/i, '');

  const [showExport, setShowExport] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  const uniqueSources = useMemo(() => dedupeSources(msg.sources, 6), [msg.sources]);
  const contentDir = useMemo(() => detectTextDir(msg.text, t.dir), [msg.text, t.dir]);

  useEffect(() => {
    if (!showExport) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setShowExport(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowExport(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [showExport]);

  if (msg.role === 'user') {
    return (
      <div className="animate-message flex justify-end">
        <div
          dir={contentDir}
          className="max-w-[85%] rounded-[20px] rounded-ee-[6px] px-4 py-2.5 text-[13.5px] leading-relaxed bg-[#222630] border border-white/[0.08] text-[#ECEEF2] whitespace-pre-wrap shadow-sm"
        >
          {msg.text}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-message group flex flex-col items-start gap-2.5">
      <div className="flex items-start gap-3 w-full">
        <div
          className={`w-6 h-6 mt-0.5 rounded-lg border flex items-center justify-center shrink-0 ${
            isGeneralMode
              ? 'bg-emerald-500/12 border-emerald-400/25'
              : 'bg-white/[0.05] border-white/[0.08]'
          }`}
        >
          {isGeneralMode ? (
            <GeneralAiGlyph className="w-3.5 h-3.5" />
          ) : (
            <Sparkles className="w-3 h-3 text-[#9AA8FF]" />
          )}
        </div>

        <div
          dir={contentDir}
          className={`flex-1 min-w-0 text-[13.5px] leading-[1.75] ${
            msg.isError
              ? 'px-4 py-3 rounded-2xl bg-rose-950/35 border border-rose-500/25 text-rose-200'
              : 'text-[#DCE0E8]'
          }`}
        >
          {msg.text ? (
            <>
              <RichMarkdown
                text={msg.text}
                t={t}
                findDocByTitle={findDocByTitle}
                onJumpToPage={onJumpToPage}
                onJumpToDocumentAndPage={onJumpToDocumentAndPage}
              />

              {!isStreaming && (
                <div
                  dir={t.dir}
                  className="mt-3 pt-2 border-t border-white/[0.05] flex flex-wrap items-center justify-between gap-2"
                >
                  <span dir="ltr" className="text-[10.5px] font-mono text-[#666D7A]">
                    {msg.modelUsed || ''}
                    {msg.responseTime ? ` · ${msg.responseTime}` : ''}
                  </span>

                  <div
                    className={`flex items-center gap-1 transition-opacity ${
                      isLast || showExport ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onCopyText(msg.text, index)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-[#8A91A0] hover:text-[#ECEEF2] hover:bg-white/[0.06] transition cursor-pointer"
                      title={t.copyTooltip}
                    >
                      {copiedIndex === index ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-300" />
                          <span className="text-emerald-300">{t.copiedBtn}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{t.copyBtn}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onRetryMessage(index)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-[#8A91A0] hover:text-[#ECEEF2] hover:bg-white/[0.06] transition cursor-pointer"
                      title={t.retryBtn}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t.retryBtn}</span>
                    </button>

                    <div className="relative" ref={exportRef}>
                      <button
                        type="button"
                        onClick={() => setShowExport((prev) => !prev)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-[#8A91A0] hover:text-[#ECEEF2] hover:bg-white/[0.06] transition cursor-pointer"
                        aria-expanded={showExport}
                        aria-haspopup="menu"
                      >
                        <Download className="w-3 h-3" />
                        <span>{t.exportBtn}</span>
                        <ChevronDown className="w-2.5 h-2.5 opacity-70" />
                      </button>

                      {showExport && (
                        <div
                          role="menu"
                          className="animate-popover absolute end-0 bottom-full mb-1 w-36 rounded-xl bg-[#1A1D24] border border-white/[0.1] shadow-2xl p-1 z-30"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setShowExport(false);
                              downloadMarkdownFile(`${cleanName}-note-${index + 1}.md`, msg.text);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] text-[#D7DBE3] hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
                          >
                            <Download className="w-3 h-3 text-cyan-300" />
                            <span>{t.exportMdLabel}</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setShowExport(false);
                              exportAsDocx(
                                docTitle,
                                msg.text,
                                `${cleanName}-note-${index + 1}.docx`,
                                lang
                              );
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] text-[#D7DBE3] hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
                          >
                            <FileText className="w-3 h-3 text-sky-300" />
                            <span>{t.exportDocxLabel}</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setShowExport(false);
                              exportAsPdf(docTitle, msg.text, lang, {
                                messages: [msg],
                                variant: isGeneralMode ? 'general' : 'assistant',
                                modeLabel: isGeneralMode
                                  ? t.exportPdf.generalModeLabel
                                  : t.exportPdf.assistantModeLabel,
                              });
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] text-[#D7DBE3] hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
                          >
                            <FileText className="w-3 h-3 text-indigo-300" />
                            <span>{t.exportPdfLabel}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <span dir={t.dir} className="inline-flex items-center gap-2 text-[#9AA8FF] text-xs font-medium py-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{t.searchingState}</span>
              <span dir="ltr" className="font-mono text-[11px] text-[#6E7585]">
                ({elapsedSeconds.toFixed(1)}s)
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Deduplicated Source Citation Chips */}
      {uniqueSources.length > 0 && selectedDoc && (
        <div dir={t.dir} className="ps-9 flex flex-wrap gap-1.5">
          {uniqueSources.map((src) => {
            const isOtherDoc = Boolean(src.document_id && src.document_id !== selectedDoc.id);
            const shortDocTitle = src.document_title
              ? src.document_title.replace(/\.pdf$/i, '')
              : '';
            const snippetBody = src.snippets.join('\n---\n');
            const tooltip = `${snippetBody}\n\n${t.scoreLabel}: ${src.score.toFixed(3)}`;
            const key = `${src.document_id || src.document_title || 'doc'}-${src.page_number}`;

            return (
              <button
                key={key}
                type="button"
                dir={t.dir}
                onClick={() => onJumpToDocumentAndPage(src.document_id, src.page_number)}
                title={tooltip}
                className={`text-[11px] px-2.5 py-1 rounded-full bg-white/[0.03] border flex items-center gap-1.5 transition cursor-pointer ${
                  isOtherDoc
                    ? 'border-amber-400/25 text-amber-200/90 hover:bg-amber-500/12 hover:border-amber-400/45'
                    : 'border-white/[0.08] text-[#A4AAB7] hover:text-[#ECEEF2] hover:bg-white/[0.07] hover:border-white/[0.16]'
                }`}
              >
                <BookOpen
                  className={`w-3 h-3 shrink-0 ${
                    isOtherDoc ? 'text-amber-300' : 'text-[#8C9BFF]'
                  }`}
                />
                {isOtherDoc && shortDocTitle && (
                  <span className="font-medium truncate max-w-[120px]">{shortDocTitle} ·</span>
                )}
                <span>
                  {t.sourceRef} {src.page_number}
                </span>
                {src.count > 1 && (
                  <span dir="ltr" className="text-[10px] opacity-60 font-mono">
                    ×{src.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Subtle Suggested Follow-ups */}
      {!isStreaming && isLast && msg.followups && msg.followups.length > 0 && (
        <div dir={t.dir} className="ps-9 pt-1 space-y-1.5 w-full">
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#666D7A]">
            {t.followUpLabel}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {msg.followups.map((fq, fIdx) => (
              <button
                key={fIdx}
                type="button"
                onClick={() => onSubmitFollowUp(fq)}
                className="text-start text-xs px-3 py-1.5 rounded-full bg-[#191C23] hover:bg-[#232732] border border-white/[0.07] hover:border-white/[0.16] text-[#B8BEC9] hover:text-[#ECEEF2] transition cursor-pointer"
                dir="auto"
              >
                {fq}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}