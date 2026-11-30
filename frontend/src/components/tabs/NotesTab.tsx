import { useEffect, useMemo, useState } from 'react';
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
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  insight: {
    ar: 'فائدة',
    fr: 'Idée clé',
    en: 'Insight',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  question: {
    ar: 'إشكال / سؤال',
    fr: 'Question',
    en: 'Question',
    cls: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
  },
  reference: {
    ar: 'مرجع',
    fr: 'Référence',
    en: 'Reference',
    cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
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
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-dot-grid">
      {/* Add Note Form */}
      <div className="p-3.5 border-b border-white/[0.07] bg-black/25 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Bookmark className="w-4 h-4 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white">{t.notesTitle}</h3>
              <p className="text-[11px] text-slate-400">{t.notesDesc}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-black/40 p-0.5 rounded-lg border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setSearchScope('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                searchScope === 'all'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.scopeAll}
            </button>
            <button
              type="button"
              onClick={() => setSearchScope('single')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                searchScope === 'single'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-white'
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
              className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />

            <select
              value={noteTag}
              onChange={(e) => setNoteTag(e.target.value as NoteItem['tag'])}
              disabled={isSavingNote}
              className="px-2.5 py-1.5 rounded-xl bg-[#111524] border border-white/[0.1] text-[11px] text-slate-200 focus:outline-none focus:border-emerald-400 cursor-pointer"
            >
              {(['quote', 'insight', 'question', 'reference'] as const).map((tg) => (
                <option key={tg} value={tg}>
                  {lang === 'ar'
                    ? TAG_META[tg].ar
                    : lang === 'fr'
                      ? TAG_META[tg].fr
                      : TAG_META[tg].en}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 bg-white/[0.04] border border-white/[0.1] rounded-xl px-2 py-1">
              <span className="text-[11px] text-slate-400">{t.sourceRef}</span>
              <input
                type="number"
                min={1}
                max={selectedDoc.total_pages}
                value={pageNumber}
                onChange={(e) => setPageNumber(Math.max(1, Number(e.target.value) || 1))}
                className="w-12 bg-transparent text-xs font-bold text-emerald-300 focus:outline-none text-center"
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
              className="flex-1 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 resize-none"
            />
            <button
              type="submit"
              disabled={isSavingNote || !noteContent.trim()}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-45 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition cursor-pointer shrink-0"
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
          <div className="flex items-center gap-1">
            {(['all', 'quote', 'insight', 'question', 'reference'] as const).map((tg) => (
              <button
                key={tg}
                type="button"
                onClick={() => setTagFilter(tg)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer ${
                  tagFilter === tg
                    ? 'bg-white/15 text-white border-white/30'
                    : 'bg-white/[0.03] text-slate-400 border-white/[0.07] hover:text-white'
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
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-[11px] text-cyan-200 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>.md</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportAsDocx(t.notesTitle, markdownNotes, 'FolioMind-Notes.docx', lang)
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-[11px] text-sky-200 cursor-pointer"
              >
                <FileText className="w-3 h-3" />
                <span>Word</span>
              </button>
              <button
                type="button"
                onClick={() => exportAsPdf(t.notesTitle, markdownNotes, lang)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-[11px] text-violet-200 cursor-pointer"
              >
                <FileText className="w-3 h-3" />
                <span>PDF</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Saved Notes List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5">
        {visibleNotes.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center mb-4">
              <Bookmark className="w-7 h-7 text-emerald-300" />
            </div>
            <p className="text-xs text-slate-400 max-w-md leading-relaxed">{t.notesEmpty}</p>
          </div>
        ) : (
          visibleNotes.map((note) => {
            const meta = TAG_META[note.tag] || TAG_META.quote;
            const tagLabel =
              lang === 'ar' ? meta.ar : lang === 'fr' ? meta.fr : meta.en;

            return (
              <div
                key={note.id}
                className="p-3.5 rounded-2xl bg-[#0D101B] border border-white/[0.08] hover:border-emerald-500/30 transition space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${meta.cls}`}
                    >
                      {tagLabel}
                    </span>
                    {note.title && (
                      <span className="text-xs font-bold text-white truncate" dir="auto">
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
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[10px] font-bold text-emerald-200 cursor-pointer"
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>
                        {note.document_title} · {t.sourceRef} {note.page_number}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      className="p-1 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p
                  className="text-xs text-slate-200 leading-relaxed whitespace-pre-line"
                  dir="auto"
                >
                  {note.content}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}