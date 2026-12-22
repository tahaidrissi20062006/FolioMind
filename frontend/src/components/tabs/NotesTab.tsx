import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Download,
  FileText,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  DocumentItem,
  LangCode,
  NoteItem,
  SearchScope,
} from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import {
  downloadMarkdownFile,
  exportAsDocx,
  exportAsPdf,
} from '../../utils/exportUtils';

interface NotesTabProps {
  t: TranslationSchema;
  lang: LangCode;
  selectedDoc: DocumentItem;
  currentPage: number;
  searchScope: SearchScope;
  setSearchScope: (scope: SearchScope) => void;
  notes: NoteItem[];
  isSavingNote: boolean;
  onAddNote: (payload: {
    page_number: number;
    title: string;
    content: string;
    tag: 'quote' | 'insight' | 'question' | 'reference';
  }) => Promise<boolean>;
  onDeleteNote: (noteId: string) => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
}

const TAG_META: Record<
  NoteItem['tag'],
  { ar: string; fr: string; en: string; cls: string }
> = {
  quote: {
    ar: 'اقتباس',
    fr: 'Citation',
    en: 'Quote',
    cls: 'bg-amber-500/12 text-amber-300 border-amber-400/25',
  },
  insight: {
    ar: 'فائدة',
    fr: 'Idée clé',
    en: 'Insight',
    cls: 'bg-emerald-500/12 text-emerald-300 border-emerald-400/25',
  },
  question: {
    ar: 'إشكال / سؤال',
    fr: 'Question',
    en: 'Question',
    cls: 'bg-violet-500/12 text-violet-300 border-violet-400/25',
  },
  reference: {
    ar: 'مرجع',
    fr: 'Référence',
    en: 'Reference',
    cls: 'bg-sky-500/12 text-sky-300 border-sky-400/25',
  },
};

export function NotesTab({
  t,
  lang,
  selectedDoc,
  currentPage,
  searchScope,
  setSearchScope,
  notes,
  isSavingNote,
  onAddNote,
  onDeleteNote,
  onJumpToDocumentAndPage,
}: NotesTabProps) {
  const [pageNumber, setPageNumber] = useState<number>(currentPage);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteTag, setNoteTag] = useState<NoteItem['tag']>('quote');
  const [tagFilter, setTagFilter] = useState<'all' | NoteItem['tag']>('all');

  useEffect(() => {
    setPageNumber(currentPage);
  }, [currentPage, selectedDoc.id]);

  const visibleNotes = useMemo(() => {
    return notes.filter((n) => {
      if (searchScope === 'single' && n.document_id !== selectedDoc.id) return false;
      if (tagFilter !== 'all' && n.tag !== tagFilter) return false;
      return true;
    });
  }, [notes, searchScope, selectedDoc.id, tagFilter]);

  const markdownNotes = useMemo(() => {
    const lines: string[] = [`# ${t.notesTitle}`, ''];
    for (const n of visibleNotes) {
      const heading = n.title ? `## ${n.title}` : `## ${n.document_title}`;
      lines.push(heading);
      lines.push(`- **Source:** ${n.document_title} (${t.sourceRef} ${n.page_number})`);
      lines.push(`> ${n.content}`);
      lines.push('');
    }
    return lines.join('\n');
  }, [visibleNotes, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim() || isSavingNote) return;
    const ok = await onAddNote({
      page_number: pageNumber,
      title: noteTitle.trim(),
      content: noteContent.trim(),
      tag: noteTag,
    });
    if (ok) {
      setNoteTitle('');
      setNoteContent('');
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent">
      {/* Add Note Form */}
      <div className="p-4 border-b border-white/[0.06] bg-[#13151A]/40 space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-400/20 flex items-center justify-center shrink-0">
              <Bookmark className="w-4 h-4 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold text-[#ECEEF2] truncate">
                {t.notesTitle}
              </h3>
              <p className="text-[11px] text-[#7E8594] truncate">{t.notesDesc}</p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 bg-[#0E1015]/80 p-0.5 rounded-full border border-white/[0.07] shrink-0">
            <button
              type="button"
              onClick={() => setSearchScope('all')}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                searchScope === 'all'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/25'
                  : 'text-[#7E8594] hover:text-[#ECEEF2]'
              }`}
            >
              {t.scopeAll}
            </button>
            <button
              type="button"
              onClick={() => setSearchScope('single')}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                searchScope === 'single'
                  ? 'bg-white/[0.1] text-[#ECEEF2] border border-white/[0.1]'
                  : 'text-[#7E8594] hover:text-[#ECEEF2]'
              }`}
            >
              {t.scopeSingle}
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <input
              type="text"
              dir="auto"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={t.noteTitlePlaceholder}
              disabled={isSavingNote}
              className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl bg-[#0E1015]/85 border border-white/[0.08] text-xs text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none focus:border-emerald-400/50 transition"
            />

            <select
              value={noteTag}
              onChange={(e) => setNoteTag(e.target.value as NoteItem['tag'])}
              disabled={isSavingNote}
              className="px-2.5 py-1.5 rounded-xl bg-[#171A21] border border-white/[0.08] text-[11.5px] text-[#D7DBE3] focus:outline-none focus:border-emerald-400/50 cursor-pointer"
            >
              {(['quote', 'insight', 'question', 'reference'] as const).map((tg) => (
                <option key={tg} value={tg} className="bg-[#171A21] text-[#ECEEF2]">
                  {lang === 'ar'
                    ? TAG_META[tg].ar
                    : lang === 'fr'
                      ? TAG_META[tg].fr
                      : TAG_META[tg].en}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 bg-[#0E1015]/85 border border-white/[0.08] rounded-xl px-2.5 py-1.5">
              <span className="text-[11px] text-[#7E8594]">{t.sourceRef}</span>
              <input
                type="number"
                min={1}
                max={selectedDoc.total_pages}
                value={pageNumber}
                onChange={(e) =>
                  setPageNumber(
                    Math.max(1, Math.min(selectedDoc.total_pages, Number(e.target.value) || 1))
                  )
                }
                className="w-11 bg-transparent text-xs font-medium text-emerald-300 focus:outline-none text-center"
              />
            </div>
          </div>

          <div className="flex items-stretch gap-2">
            <textarea
              rows={2}
              dir="auto"
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder={t.noteContentPlaceholder}
              disabled={isSavingNote}
              className="flex-1 px-3.5 py-2 rounded-xl bg-[#0E1015]/85 border border-white/[0.08] text-xs text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none focus:border-emerald-400/50 resize-none transition leading-relaxed"
            />
            <button
              type="submit"
              disabled={isSavingNote || !noteContent.trim()}
              className="px-4 py-2 rounded-2xl bg-emerald-400/90 hover:bg-emerald-300 disabled:opacity-40 text-[#0B0C0F] font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0"
            >
              {isSavingNote ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t.noteSavingBtn}</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.noteSaveBtn}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Filter & Export Bar */}
        <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
          <div className="flex items-center gap-1 flex-wrap">
            {(['all', 'quote', 'insight', 'question', 'reference'] as const).map((tg) => (
              <button
                key={tg}
                type="button"
                onClick={() => setTagFilter(tg)}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium border transition cursor-pointer ${
                  tagFilter === tg
                    ? 'bg-white/[0.1] text-[#ECEEF2] border-white/[0.18]'
                    : 'bg-white/[0.02] text-[#7E8594] border-white/[0.06] hover:text-[#ECEEF2]'
                }`}
              >
                {tg === 'all'
                  ? t.allFoldersLabel
                  : lang === 'ar'
                    ? TAG_META[tg].ar
                    : lang === 'fr'
                      ? TAG_META[tg].fr
                      : TAG_META[tg].en}
              </button>
            ))}
          </div>

          {visibleNotes.length > 0 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => downloadMarkdownFile('FolioMind-Notes.md', markdownNotes)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <Download className="w-3 h-3 text-cyan-300" />
                <span>.md</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportAsDocx(t.notesTitle, markdownNotes, 'FolioMind-Notes.docx', lang)
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-sky-300" />
                <span>Word</span>
              </button>
              <button
                type="button"
                onClick={() => exportAsPdf(t.notesTitle, markdownNotes, lang)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-indigo-300" />
                <span>PDF</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Saved Notes List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
        {visibleNotes.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 border border-emerald-400/20 flex items-center justify-center mb-3.5">
              <Bookmark className="w-6 h-6 text-emerald-300" />
            </div>
            <p className="text-xs text-[#7E8594] max-w-md leading-relaxed">{t.notesEmpty}</p>
          </div>
        ) : (
          <div className="max-w-[74ch] mx-auto space-y-2.5 pb-6">
            {visibleNotes.map((note) => {
              const meta = TAG_META[note.tag] || TAG_META.quote;
              const tagLabel =
                lang === 'ar' ? meta.ar : lang === 'fr' ? meta.fr : meta.en;

              return (
                <div
                  key={note.id}
                  className="p-4 rounded-2xl bg-[#171A21] border border-white/[0.06] hover:border-emerald-400/25 transition space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-medium shrink-0 ${meta.cls}`}
                      >
                        {tagLabel}
                      </span>
                      {note.title && (
                        <span
                          className="text-[12.5px] font-semibold text-[#ECEEF2] truncate"
                          dir="auto"
                        >
                          {note.title}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToDocumentAndPage(note.document_id, note.page_number)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/25 text-[10.5px] font-medium text-emerald-200 transition cursor-pointer"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>
                          {note.document_title} · {t.sourceRef} {note.page_number}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(note.id)}
                        className="p-1.5 rounded-lg text-[#666D7A] hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer"
                        aria-label={lang === 'ar' ? 'حذف الملاحظة' : lang === 'fr' ? 'Supprimer' : 'Delete note'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p
                    className="text-[13px] text-[#DCE0E8] leading-[1.75] whitespace-pre-line"
                    dir="auto"
                  >
                    {note.content}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
