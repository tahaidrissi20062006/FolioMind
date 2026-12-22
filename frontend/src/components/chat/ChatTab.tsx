import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Code2,
  Compass,
  CornerDownLeft,
  FileText,
  HelpCircle,
  Library,
  Lightbulb,
  ListChecks,
  MessageSquarePlus,
  Pencil,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  ChatSessionItem,
  DocumentItem,
  LangCode,
  SearchScope,
} from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import { GeneralAiGlyph } from '../common/GeneralAiGlyph';
import { MessageBubble } from './MessageBubble';

interface StardustSpec {
  left: string;
  bottom: string;
  size: number;
  delay: string;
  duration: string;
  drift: string;
  opacity: number;
}

const STARDUST_PARTICLES: StardustSpec[] = [
  { left: '8%', bottom: '8px', size: 2, delay: '0s', duration: '4.8s', drift: '6px', opacity: 0.45 },
  { left: '14%', bottom: '18px', size: 1.5, delay: '1.2s', duration: '5.6s', drift: '-4px', opacity: 0.35 },
  { left: '20%', bottom: '4px', size: 2.5, delay: '0.6s', duration: '4.4s', drift: '8px', opacity: 0.55 },
  { left: '26%', bottom: '14px', size: 1.5, delay: '2.1s', duration: '5.2s', drift: '-5px', opacity: 0.4 },
  { left: '32%', bottom: '10px', size: 2, delay: '0.9s', duration: '4.9s', drift: '4px', opacity: 0.5 },
  { left: '38%', bottom: '20px', size: 1.5, delay: '2.7s', duration: '5.4s', drift: '-6px', opacity: 0.35 },
  { left: '43%', bottom: '6px', size: 2, delay: '1.5s', duration: '4.3s', drift: '5px', opacity: 0.6 },
  { left: '48%', bottom: '12px', size: 3, delay: '0.3s', duration: '5.0s', drift: '-3px', opacity: 0.55 },
  { left: '53%', bottom: '5px', size: 1.5, delay: '2.4s', duration: '4.6s', drift: '7px', opacity: 0.45 },
  { left: '58%', bottom: '16px', size: 2, delay: '1.1s', duration: '5.5s', drift: '-8px', opacity: 0.5 },
  { left: '63%', bottom: '8px', size: 2, delay: '0.7s', duration: '4.7s', drift: '6px', opacity: 0.45 },
  { left: '68%', bottom: '18px', size: 1.5, delay: '2.9s', duration: '5.3s', drift: '-4px', opacity: 0.38 },
  { left: '74%', bottom: '6px', size: 2.5, delay: '1.8s', duration: '4.5s', drift: '5px', opacity: 0.52 },
  { left: '80%', bottom: '14px', size: 1.5, delay: '0.4s', duration: '5.1s', drift: '-7px', opacity: 0.4 },
  { left: '86%', bottom: '9px', size: 2, delay: '2.2s', duration: '4.8s', drift: '4px', opacity: 0.48 },
  { left: '91%', bottom: '16px', size: 1.5, delay: '1.6s', duration: '5.7s', drift: '-5px', opacity: 0.35 },
];

interface ChatTabProps {
  t: TranslationSchema;
  lang: LangCode;
  selectedDoc: DocumentItem | null;
  sessions: ChatSessionItem[];
  activeSessionId: string | null;
  onSelectSession: (sessionId: string) => void;
  onCreateSession: () => void;
  onRenameSession: (sessionId: string, newTitle: string) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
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
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateSession,
  onRenameSession,
  onDeleteSession,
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
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editTitleValue, setEditTitleValue] = useState('');
  const [isComposerFocused, setIsComposerFocused] = useState(false);
  const cancelRenameRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isGeneralScope = searchScope === 'general' || !selectedDoc;
  const emptyPrompts = isGeneralScope ? t.generalSuggestedPrompts : t.suggestedPrompts;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [inputQuestion]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputQuestion.trim() || isStreaming) return;
    onSubmitQuestion(inputQuestion);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (inputQuestion.trim() && !isStreaming) {
        onSubmitQuestion(inputQuestion);
      }
    }
  };

  const startEditing = (sess: ChatSessionItem, e: React.MouseEvent) => {
    e.stopPropagation();
    cancelRenameRef.current = false;
    setEditingSessionId(sess.id);
    setEditTitleValue(sess.title);
  };

  const commitRename = async (sessId: string) => {
    if (cancelRenameRef.current) {
      cancelRenameRef.current = false;
      setEditingSessionId(null);
      return;
    }
    if (editTitleValue.trim()) {
      await onRenameSession(sessId, editTitleValue.trim());
    }
    setEditingSessionId(null);
  };

  const stardustColorClass = isGeneralScope
    ? 'bg-emerald-200'
    : searchScope === 'all'
      ? 'bg-amber-200'
      : 'bg-indigo-100';

  return (
    <>
      {/* Sleek Multi-Session Pill Strip */}
      <div className="px-3.5 py-2 border-b border-white/[0.05] flex items-center gap-1.5 overflow-x-auto shrink-0">
        {sessions.map((sess) => {
          const isActive = sess.id === activeSessionId;
          const isEditing = editingSessionId === sess.id;

          return (
            <div
              key={sess.id}
              onClick={() => !isStreaming && !isEditing && onSelectSession(sess.id)}
              className={`group/s inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium border transition shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-white/[0.09] border-white/[0.14] text-[#ECEEF2]'
                  : 'bg-transparent border-white/[0.05] text-[#7E8594] hover:text-[#ECEEF2] hover:bg-white/[0.04]'
              }`}
            >
              {isEditing ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitRename(sess.id);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1"
                >
                  <input
                    type="text"
                    autoFocus
                    dir="auto"
                    value={editTitleValue}
                    onChange={(e) => setEditTitleValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        cancelRenameRef.current = true;
                        setEditingSessionId(null);
                      }
                    }}
                    onBlur={() => commitRename(sess.id)}
                    className="w-28 bg-black/50 border border-[#8C9BFF]/60 rounded-md px-1.5 py-0.5 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label={t.sendLabel}
                    className="text-emerald-300 hover:text-emerald-200 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                </form>
              ) : (
                <>
                  <span className="truncate max-w-[140px]" dir="auto">
                    {sess.title}
                  </span>
                  {isActive && !isStreaming && (
                    <button
                      type="button"
                      onClick={(e) => startEditing(sess, e)}
                      title={t.renameSessionTooltip}
                      aria-label={t.renameSessionTooltip}
                      className="opacity-55 hover:opacity-100 text-[#B8BEC9] transition cursor-pointer"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                    </button>
                  )}
                  {sessions.length > 1 && !isStreaming && (
                    <button
                      type="button"
                      aria-label={t.closeLabel}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(t.deleteSessionConfirm)) {
                          onDeleteSession(sess.id);
                        }
                      }}
                      className="opacity-0 group-hover/s:opacity-100 text-[#7E8594] hover:text-rose-300 transition cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}

        <button
          type="button"
          disabled={isStreaming}
          onClick={onCreateSession}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.03] hover:bg-white/[0.08] disabled:opacity-40 border border-white/[0.08] text-[#B8BEC9] hover:text-white text-[11.5px] font-medium transition shrink-0 cursor-pointer"
        >
          <MessageSquarePlus className="w-3 h-3" />
          <span>{t.newChatSessionBtn}</span>
        </button>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-6 bg-dot-grid">
        {messages.length === 0 ? (
          <div className="h-full max-w-2xl mx-auto flex flex-col items-center justify-center text-center px-2">
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center mb-5 shadow-lg ${
                isGeneralScope
                  ? 'bg-emerald-500/12 border-emerald-400/25'
                  : 'bg-[#1B1E26] border-white/[0.08]'
              }`}
            >
              {isGeneralScope ? (
                <GeneralAiGlyph className="w-6 h-6" />
              ) : (
                <Compass className="w-6 h-6 text-[#9AA8FF]" />
              )}
            </div>

            <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#ECEEF2] mb-2">
              {isGeneralScope ? t.scopeGeneral : t.emptyChatTitle}
            </h3>
            <p className="text-xs sm:text-[13.5px] text-[#8A91A0] max-w-md mb-7 leading-relaxed">
              {isGeneralScope ? t.inputPlaceholderGeneral : t.emptyChatDesc}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 w-full max-w-2xl">
              {emptyPrompts.map((promptText, pIdx) => (
                <button
                  key={pIdx}
                  type="button"
                  onClick={() => onSubmitQuestion(promptText)}
                  className={`group text-start p-3.5 rounded-2xl bg-[#191C23]/90 hover:bg-[#21252F] border border-white/[0.065] text-xs text-[#C7CCD6] hover:text-white transition-all flex flex-col justify-between gap-2.5 cursor-pointer ${
                    isGeneralScope
                      ? 'hover:border-emerald-400/30'
                      : 'hover:border-white/[0.14]'
                  }`}
                >
                  <span className="leading-relaxed" dir={t.dir}>
                    {promptText}
                  </span>
                  <div
                    className={`w-full flex items-center justify-between text-[#666D7A] transition ${
                      isGeneralScope
                        ? 'group-hover:text-emerald-300'
                        : 'group-hover:text-[#9AA8FF]'
                    }`}
                  >
                    <CornerDownLeft className="w-3.5 h-3.5" />
                    <Sparkles className="w-3 h-3 opacity-0 group-hover:opacity-100 transition" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-6">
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
                searchScope={searchScope}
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
        )}
      </div>

      {/* Floating Glass Pill Composer with Ambient Horizon Glow & Stardust */}
      <div className="relative px-3 sm:px-6 pb-4 pt-2 shrink-0 bg-gradient-to-t from-[#13151A] via-[#13151A]/90 to-transparent">
        <div className="max-w-3xl mx-auto space-y-2">
          {/* Wrapping Scope Switcher + Quick Actions (document mode only, never clipped) */}
          {!isStreaming && selectedDoc && (
            <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
              <div className="shrink-0 inline-flex items-center bg-[#181B22] p-0.5 rounded-full border border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setSearchScope('single')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                    searchScope === 'single'
                      ? 'bg-white/[0.12] text-[#ECEEF2]'
                      : 'text-[#7E8594] hover:text-[#ECEEF2]'
                  }`}
                >
                  <FileText className="w-3 h-3" />
                  <span>{t.scopeSingle}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchScope('all')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                    searchScope === 'all'
                      ? 'bg-amber-400/20 text-amber-200'
                      : 'text-[#7E8594] hover:text-[#ECEEF2]'
                  }`}
                >
                  <Library className="w-3 h-3" />
                  <span>{t.scopeAll}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchScope('general')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                    searchScope === 'general'
                      ? 'bg-emerald-400/20 text-emerald-200'
                      : 'text-[#7E8594] hover:text-[#ECEEF2]'
                  }`}
                >
                  <GeneralAiGlyph className="w-3 h-3" />
                  <span>{t.scopeGeneral}</span>
                </button>
              </div>

              {searchScope !== 'general' && (
                <>
                  <div className="hidden sm:block h-3.5 w-px bg-white/[0.08] shrink-0 mx-0.5" />
                  {t.quickActions.map((qa, qIdx) => {
                    const icons = [ListChecks, Lightbulb, Code2, HelpCircle];
                    const IconComp = icons[qIdx % icons.length];
                    return (
                      <button
                        key={qIdx}
                        type="button"
                        onClick={() => onSubmitQuestion(qa.prompt)}
                        className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.025] hover:bg-white/[0.07] border border-white/[0.06] text-[11px] text-[#969CA8] hover:text-[#ECEEF2] transition cursor-pointer"
                      >
                        <IconComp className="w-3 h-3 text-[#8C9BFF]" />
                        <span>{qa.label}</span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          )}

          {/* Composer Pill Wrapper with Subtle Arched Glow & Particles */}
          <div className="relative pt-3">
            <div className="pointer-events-none absolute inset-x-4 top-0 bottom-4 overflow-hidden">
              <div
                className={`fm-horizon-glow absolute left-1/2 -bottom-6 w-[78%] h-14 rounded-full blur-2xl transition-opacity duration-500 ${
                  isGeneralScope
                    ? 'bg-emerald-300/20'
                    : searchScope === 'all'
                      ? 'bg-amber-200/20'
                      : isComposerFocused || isStreaming
                        ? 'bg-[#C7D2FE]/30'
                        : 'bg-[#C7D2FE]/18'
                }`}
              />
              {STARDUST_PARTICLES.map((p, idx) => (
                <span
                  key={idx}
                  className={`fm-stardust absolute rounded-full ${stardustColorClass}`}
                  style={
                    {
                      left: p.left,
                      bottom: p.bottom,
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      animationDelay: p.delay,
                      animationDuration: p.duration,
                      '--dust-drift': p.drift,
                      '--dust-opacity': String(
                        isComposerFocused || isStreaming ? Math.min(0.85, p.opacity + 0.25) : p.opacity
                      ),
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>

            <form
              onSubmit={handleFormSubmit}
              className={`relative z-10 flex items-end gap-2 ps-4 pe-2 py-2 rounded-[26px] bg-[#191C24]/92 backdrop-blur-2xl border transition-all shadow-[0_14px_38px_-14px_rgba(0,0,0,0.85)] ${
                isComposerFocused
                  ? isGeneralScope
                    ? 'border-emerald-400/45 shadow-[0_0_28px_rgba(52,211,153,0.12)]'
                    : searchScope === 'all'
                      ? 'border-amber-400/45 shadow-[0_0_28px_rgba(251,191,36,0.12)]'
                      : 'border-white/[0.22] shadow-[0_0_30px_rgba(165,180,252,0.14)]'
                  : 'border-white/[0.11] hover:border-white/[0.16]'
              }`}
            >
              <textarea
                ref={textareaRef}
                rows={1}
                dir="auto"
                value={inputQuestion}
                onChange={(e) => setInputQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => setIsComposerFocused(true)}
                onBlur={() => setIsComposerFocused(false)}
                placeholder={
                  isGeneralScope
                    ? t.inputPlaceholderGeneral
                    : searchScope === 'all'
                      ? t.inputPlaceholderAll
                      : t.inputPlaceholder
                }
                className="flex-1 py-1.5 bg-transparent text-[13.5px] leading-relaxed text-[#ECEEF2] placeholder-[#6E7585] focus:outline-none resize-none max-h-[132px]"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStreaming}
                  className="shrink-0 w-9 h-9 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-rose-200 flex items-center justify-center transition cursor-pointer"
                  title={t.stopBtn}
                  aria-label={t.stopBtn}
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!inputQuestion.trim()}
                  className={`shrink-0 w-9 h-9 rounded-full disabled:opacity-25 flex items-center justify-center transition-all cursor-pointer ${
                    isGeneralScope
                      ? 'bg-emerald-300 hover:bg-emerald-200 text-[#0B0C0F]'
                      : searchScope === 'all'
                        ? 'bg-amber-300 hover:bg-amber-200 text-[#0B0C0F]'
                        : 'bg-[#ECEEF2] hover:bg-white text-[#0B0C0F]'
                  }`}
                  aria-label={t.sendLabel}
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.4]" />
                </button>
              )}
            </form>
          </div>
        </div>
      </div>
    </>
  );
}