import { BookOpen, Check, Copy, Download, FileText, Loader2, RotateCcw } from 'lucide-react';
import type { ChatMessage, DocumentItem, LangCode } from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import { RichMarkdown } from '../common/RichMarkdown';
import { downloadMarkdownFile, exportAsDocx, exportAsPdf } from '../../utils/exportUtils';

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
  findDocByTitle,
  onCopyText,
  onRetryMessage,
  onJumpToPage,
  onJumpToDocumentAndPage,
  onSubmitFollowUp,
}: MessageBubbleProps) {
  const docTitle = selectedDoc?.title || 'FolioMind AI';
  const cleanName = docTitle.replace(/\.pdf$/i, '');

  return (
    <div
      className={`animate-message flex flex-col ${
        msg.role === 'user' ? 'items-end' : 'items-start'
      }`}
    >
      <div
        dir="auto"
        className={`relative group max-w-[92%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
          msg.role === 'user'
            ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-600/20 whitespace-pre-wrap'
            : msg.isError
            ? 'bg-rose-950/40 border border-rose-500/35 text-rose-200 shadow-lg'
            : 'bg-[#111420]/95 border border-white/[0.08] text-slate-200 shadow-lg'
        }`}
      >
        {msg.text ? (
          <>
            {msg.role === 'model' ? (
              <RichMarkdown
                text={msg.text}
                t={t}
                findDocByTitle={findDocByTitle}
                onJumpToPage={onJumpToPage}
                onJumpToDocumentAndPage={onJumpToDocumentAndPage}
              />
            ) : (
              msg.text
            )}
            {msg.role === 'model' && !isStreaming && (
              <div className="mt-3 pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-slate-500">
                  {msg.modelUsed || ''}
                  {msg.responseTime ? ` • ${msg.responseTime}` : ''}
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => onRetryMessage(index)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-violet-300 transition cursor-pointer"
                    title={t.retryBtn}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t.retryBtn}</span>
                  </button>
                  <button
                    onClick={() => onCopyText(msg.text, index)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300 transition cursor-pointer"
                    title={t.copyTooltip}
                  >
                    {copiedIndex === index ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => downloadMarkdownFile(`${cleanName}-note-${index + 1}.md`, msg.text)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300 transition cursor-pointer"
                    title="Download response (.md)"
                  >
                    <Download className="w-3 h-3" />
                    <span>.md</span>
                  </button>
                  <button
                    onClick={() =>
                      exportAsDocx(docTitle, msg.text, `${cleanName}-note-${index + 1}.docx`, lang)
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-sky-300 transition cursor-pointer"
                    title="Export response as Word (.docx)"
                  >
                    <FileText className="w-3 h-3" />
                    <span>Word</span>
                  </button>
                  <button
                    onClick={() => exportAsPdf(docTitle, msg.text, lang)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-violet-300 transition cursor-pointer"
                    title="Export response as PDF"
                  >
                    <FileText className="w-3 h-3" />
                    <span>PDF</span>
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <span className="inline-flex items-center gap-2.5 text-cyan-300 text-xs font-medium">
            <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
            <span>{t.searchingState}</span>
            <span className="font-mono text-[11px] text-slate-400">
              ({elapsedSeconds.toFixed(1)}s)
            </span>
          </span>
        )}
      </div>

      {msg.role === 'model' && msg.sources && msg.sources.length > 0 && selectedDoc && (
        <div className="mt-2 max-w-[92%] flex flex-wrap gap-1.5">
          {msg.sources.slice(0, 5).map((src, sIdx) => {
            const isOtherDoc = src.document_id && src.document_id !== selectedDoc.id;
            const shortDocTitle = src.document_title
              ? src.document_title.replace(/\.pdf$/i, '')
              : '';
            return (
              <button
                key={sIdx}
                onClick={() => onJumpToDocumentAndPage(src.document_id, src.page_number)}
                className={`text-[11px] px-2.5 py-1 rounded-lg bg-[#111420] border text-slate-300 hover:text-white flex items-center gap-1.5 transition cursor-pointer ${
                  isOtherDoc
                    ? 'border-amber-500/35 hover:bg-amber-500/20 hover:border-amber-400/60'
                    : 'border-white/[0.08] hover:bg-violet-500/20 hover:border-violet-500/40'
                }`}
                title={src.snippet}
              >
                <BookOpen
                  className={`w-3 h-3 shrink-0 ${
                    isOtherDoc ? 'text-amber-400' : 'text-cyan-400'
                  }`}
                />
                {isOtherDoc && shortDocTitle && (
                  <span className="text-amber-200 font-medium truncate max-w-[130px]">
                    {shortDocTitle} •
                  </span>
                )}
                <span>
                  {t.sourceRef} {src.page_number}
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-emerald-400 font-mono text-[10px]">
                  {src.score.toFixed(3)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {msg.role === 'model' &&
        !isStreaming &&
        isLast &&
        msg.followups &&
        msg.followups.length > 0 && (
          <div className="mt-3 max-w-[92%] space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {t.followUpLabel}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {msg.followups.map((fq, fIdx) => (
                <button
                  key={fIdx}
                  onClick={() => onSubmitFollowUp(fq)}
                  className="text-start text-xs px-3 py-1.5 rounded-xl bg-violet-500/10 hover:bg-violet-500/25 border border-violet-500/25 hover:border-violet-400/50 text-violet-200 hover:text-white transition cursor-pointer"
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