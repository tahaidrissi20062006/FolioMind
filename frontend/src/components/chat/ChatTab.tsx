import React from 'react';
import {
  Bot,
  Code2,
  Compass,
  FileText,
  HelpCircle,
  Library,
  Lightbulb,
  ListChecks,
  Send,
  Sparkles,
  Square,
} from 'lucide-react';
import type { ChatMessage, DocumentItem, LangCode, SearchScope } from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import { MessageBubble } from './MessageBubble';

interface ChatTabProps {
  t: TranslationSchema;
  lang: LangCode;
  selectedDoc: DocumentItem | null;
  searchScope: SearchScope;
  setSearchScope: (scope: SearchScope) => void;
  messages: ChatMessage[];
  inputQuestion: string;
  setInputQuestion: (q: string) => void;
  isStreaming: boolean;
  elapsedSeconds: number;
  copiedIndex: number | null;
  chatEndRef: React.RefObject<HTMLDivElement | null>;
  findDocByTitle: (rawTitle: string) => DocumentItem | undefined;
  onCopyText: (text: string, idx: number) => void;
  onRetryMessage: (idx: number) => void;
  onStopStreaming: () => void;
  onSubmitQuestion: (questionText: string) => void;
  onJumpToPage: (page: number) => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
}

export function ChatTab({
  t,
  lang,
  selectedDoc,
  searchScope,
  setSearchScope,
  messages,
  inputQuestion,
  setInputQuestion,
  isStreaming,
  elapsedSeconds,
  copiedIndex,
  chatEndRef,
  findDocByTitle,
  onCopyText,
  onRetryMessage,
  onStopStreaming,
  onSubmitQuestion,
  onJumpToPage,
  onJumpToDocumentAndPage,
}: ChatTabProps) {
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitQuestion(inputQuestion);
  };

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5 bg-dot-grid">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-violet-500/20 to-cyan-500/20 border border-white/10 flex items-center justify-center mb-4 shadow-lg">
              {searchScope === 'general' ? (
                <Bot className="w-7 h-7 text-emerald-300" />
              ) : (
                <Compass className="w-7 h-7 text-cyan-300" />
              )}
            </div>
            <h3 className="text-lg font-bold text-white mb-1.5">
              {searchScope === 'general'
                ? lang === 'ar'
                  ? 'المساعد الذكي العام (خارج الكتب)'
                  : 'General AI Assistant'
                : t.emptyChatTitle}
            </h3>
            <p className="text-xs text-slate-400 max-w-md mb-6 leading-relaxed">
              {searchScope === 'general'
                ? lang === 'ar'
                  ? 'اسأل في البرمجة، العلوم، الصياغة، التاريخ، أو أي موضوع عام بحرية كاملة.'
                  : 'Ask anything across programming, science, writing, or general knowledge.'
                : t.emptyChatDesc}
            </p>

            {selectedDoc && searchScope !== 'general' && (
              <div className="w-full max-w-md space-y-2">
                {t.suggestedPrompts.map((promptText, pIdx) => (
                  <button
                    key={pIdx}
                    onClick={() => onSubmitQuestion(promptText)}
                    className="w-full text-start px-4 py-2.5 rounded-xl bg-white/[0.03] hover:bg-violet-500/15 border border-white/[0.08] hover:border-violet-500/40 text-xs text-slate-300 hover:text-white transition-all flex items-center justify-between group cursor-pointer"
                  >
                    <span>{promptText}</span>
                    <Sparkles className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 transition" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {messages.map((msg, idx) => (
          <MessageBubble
            key={idx}
            msg={msg}
            index={idx}
            isLast={idx === messages.length - 1}
            isStreaming={isStreaming}
            elapsedSeconds={elapsedSeconds}
            copiedIndex={copiedIndex}
            lang={lang}
            t={t}
            selectedDoc={selectedDoc}
            findDocByTitle={findDocByTitle}
            onCopyText={onCopyText}
            onRetryMessage={onRetryMessage}
            onJumpToPage={onJumpToPage}
            onJumpToDocumentAndPage={onJumpToDocumentAndPage}
            onSubmitFollowUp={onSubmitQuestion}
          />
        ))}
        <div ref={chatEndRef} />
      </div>

      <div className="px-4 pb-4 pt-2 bg-gradient-to-t from-[#0B0D15] via-[#0B0D15]/95 to-transparent space-y-2">
        {!isStreaming && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <div className="shrink-0 inline-flex items-center bg-black/50 p-0.5 rounded-lg border border-white/[0.1]">
              {selectedDoc && (
                <>
                  <button
                    type="button"
                    onClick={() => setSearchScope('single')}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      searchScope === 'single'
                        ? 'bg-violet-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    <span>{t.scopeSingle}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSearchScope('all')}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      searchScope === 'all'
                        ? 'bg-gradient-to-r from-amber-500 to-cyan-500 text-slate-950 font-bold shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Library className="w-3 h-3" />
                    <span>{t.scopeAll}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setSearchScope('general')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                  searchScope === 'general'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Bot className="w-3 h-3" />
                <span>{t.scopeGeneral}</span>
              </button>
            </div>

            {selectedDoc && searchScope !== 'general' && (
              <>
                <div className="h-4 w-[1px] bg-white/[0.08] shrink-0 mx-0.5" />
                {t.quickActions.map((qa, qIdx) => {
                  const icons = [ListChecks, Lightbulb, Code2, HelpCircle];
                  const IconComp = icons[qIdx % icons.length];
                  return (
                    <button
                      key={qIdx}
                      type="button"
                      onClick={() => onSubmitQuestion(qa.prompt)}
                      className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-violet-500/15 border border-white/[0.07] hover:border-violet-500/35 text-[11px] text-slate-300 hover:text-white transition cursor-pointer"
                    >
                      <IconComp className="w-3 h-3 text-cyan-400" />
                      <span>{qa.label}</span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        )}

        <form
          onSubmit={handleFormSubmit}
          className={`flex items-center gap-2 p-1.5 rounded-2xl bg-[#111420] border transition-all ${
            searchScope === 'general'
              ? 'border-emerald-500/40 focus-within:border-emerald-400/75 focus-within:shadow-[0_0_20px_rgba(16,185,129,0.15)]'
              : searchScope === 'all'
              ? 'border-amber-500/35 focus-within:border-amber-400/70 focus-within:shadow-[0_0_20px_rgba(245,158,11,0.15)]'
              : 'border-white/[0.1] focus-within:border-violet-500/60 focus-within:shadow-[0_0_20px_rgba(139,92,246,0.15)]'
          }`}
        >
          <input
            type="text"
            dir="auto"
            value={inputQuestion}
            onChange={(e) => setInputQuestion(e.target.value)}
            placeholder={
              searchScope === 'general'
                ? t.inputPlaceholderGeneral
                : searchScope === 'all'
                ? t.inputPlaceholderAll
                : t.inputPlaceholder
            }
            className="flex-1 px-3.5 py-2 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStreaming}
              className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              title={t.stopBtn}
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>{t.stopBtn}</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!inputQuestion.trim()}
              className={`p-2.5 rounded-xl disabled:opacity-40 flex items-center justify-center transition-all shadow-md cursor-pointer ${
                searchScope === 'general'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950'
                  : searchScope === 'all'
                  ? 'bg-gradient-to-r from-amber-500 to-cyan-500 hover:from-amber-400 hover:to-cyan-400 text-slate-950'
                  : 'bg-gradient-to-r from-violet-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400 text-white'
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </form>
      </div>
    </>
  );
}