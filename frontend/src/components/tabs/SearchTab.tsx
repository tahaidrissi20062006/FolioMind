import React from 'react';
import { BookOpen, FileText, Library, Loader2, Search, X } from 'lucide-react';
import type { DocumentItem, ExactSearchResult, LangCode, SearchScope } from '../../types';
import type { TranslationSchema } from '../../i18n/translations';

interface SearchTabProps {
  t: TranslationSchema;
  lang: LangCode;
  selectedDoc: DocumentItem;
  searchScope: SearchScope;
  setSearchScope: (scope: SearchScope) => void;
  keywordQuery: string;
  setKeywordQuery: (q: string) => void;
  lastSearchedTerm: string;
  exactResults: ExactSearchResult[];
  isSearchingKeywords: boolean;
  onRunExactSearch: (e?: React.FormEvent) => void;
  onClearSearch: () => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
}

export function SearchTab({
  t,
  lang,
  selectedDoc,
  searchScope,
  setSearchScope,
  keywordQuery,
  setKeywordQuery,
  lastSearchedTerm,
  exactResults,
  isSearchingKeywords,
  onRunExactSearch,
  onClearSearch,
  onJumpToDocumentAndPage,
}: SearchTabProps) {
  const totalExactOccurrences = exactResults.reduce((acc, r) => acc + r.match_count, 0);

  const highlightSearchTerm = (snippet: string, term: string) => {
    if (!term.trim()) return snippet;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = snippet.split(new RegExp(`(${escaped})`, 'gi'));
    return parts.map((part, idx) =>
      part.toLowerCase() === term.toLowerCase() ? (
        <mark
          key={idx}
          className="bg-amber-400/30 text-amber-200 font-bold px-1 rounded border border-amber-400/40"
        >
          {part}
        </mark>
      ) : (
        <span key={idx}>{part}</span>
      )
    );
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-5 bg-dot-grid space-y-4">
      <div className="p-4 rounded-2xl bg-[#0E111B]/95 border border-white/[0.08] shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Search className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {lang === 'ar'
                  ? 'محرك البحث الحرفي الفوري'
                  : lang === 'fr'
                  ? 'Recherche Exacte par Mot-Clé'
                  : 'Exact Keyword & Phrase Finder'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {lang === 'ar'
                  ? 'اعثر على كل الصفحات التي وردت فيها كلمة أو عبارة بدقة وانتقل إليها فوراً'
                  : 'Locate every exact occurrence across pages and jump straight to the source'}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center bg-black/50 p-0.5 rounded-lg border border-white/[0.1]">
            <button
              type="button"
              onClick={() => setSearchScope('single')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                searchScope !== 'all'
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
          </div>
        </div>

        <form onSubmit={onRunExactSearch} className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              dir="auto"
              value={keywordQuery}
              onChange={(e) => setKeywordQuery(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'اكتب كلمة، مصطلحاً، أو نص حديث للبحث الحرفي...'
                  : 'Enter an exact word, term, or phrase...'
              }
              className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/[0.1] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/70"
            />
            {keywordQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={!keywordQuery.trim() || isSearchingKeywords}
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-40 text-slate-950 text-xs font-bold shadow-lg shadow-amber-500/20 transition cursor-pointer"
          >
            {isSearchingKeywords ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>{lang === 'ar' ? 'بحث' : 'Find'}</span>
          </button>
        </form>

        {lastSearchedTerm && !isSearchingKeywords && (
          <div className="pt-1 flex items-center justify-between text-xs text-slate-400">
            <span>
              {lang === 'ar'
                ? `تم العثور على ${totalExactOccurrences} تطابق في ${exactResults.length} صفحة لـ «${lastSearchedTerm}»`
                : `Found ${totalExactOccurrences} matches across ${exactResults.length} pages for "${lastSearchedTerm}"`}
            </span>
          </div>
        )}
      </div>

      {exactResults.length > 0 ? (
        <div className="space-y-2.5">
          {exactResults.map((res, rIdx) => {
            const shortDoc = res.document_title.replace(/\.pdf$/i, '');
            const isOtherDoc = res.document_id !== selectedDoc.id;
            return (
              <div
                key={rIdx}
                onClick={() => onJumpToDocumentAndPage(res.document_id, res.page_number)}
                dir="auto"
                className="group p-4 rounded-2xl bg-[#0E111B]/95 hover:bg-[#141827] border border-white/[0.08] hover:border-amber-400/45 transition-all cursor-pointer shadow-md space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                        isOtherDoc
                          ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                          : 'bg-cyan-500/15 text-cyan-300 border-cyan-400/35'
                      }`}
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>
                        {t.sourceRef}: {res.page_number}
                      </span>
                    </span>
                    <span className="text-xs font-medium text-slate-400 truncate">
                      {shortDoc}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white/[0.05] text-amber-300">
                    {lang === 'ar'
                      ? `${res.match_count} تطابق`
                      : `${res.match_count} match${res.match_count > 1 ? 'es' : ''}`}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {highlightSearchTerm(res.snippet, lastSearchedTerm)}
                </p>
              </div>
            );
          })}
        </div>
      ) : lastSearchedTerm && !isSearchingKeywords ? (
        <div className="p-8 rounded-2xl border border-dashed border-white/[0.1] text-center space-y-1.5">
          <p className="text-sm font-semibold text-slate-300">
            {lang === 'ar'
              ? `لا توجد نتائج مطابقة للعبارة «${lastSearchedTerm}»`
              : `No exact matches found for "${lastSearchedTerm}"`}
          </p>
          <p className="text-xs text-slate-500">
            {lang === 'ar'
              ? 'جرّب البحث بكلمة مفردة أو التبديل إلى نطاق «كل الخزنة».'
              : 'Try a shorter keyword or switch scope to "All Vault".'}
          </p>
        </div>
      ) : (
        <div className="p-8 rounded-2xl border border-dashed border-white/[0.1] text-center space-y-2">
          <Search className="w-10 h-10 text-amber-400/70 mx-auto" />
          <p className="text-sm font-semibold text-slate-200">
            {lang === 'ar'
              ? 'ابحث عن أي لفظ أو مصطلح في ثوانٍ'
              : 'Search any exact word or phrase in milliseconds'}
          </p>
          <p className="text-xs text-slate-500">
            {lang === 'ar'
              ? 'انقر على أي نتيجة للانتقال فوراً إلى رقم الصفحة داخل عارض PDF.'
              : 'Click any result card to jump straight to that page in the PDF viewer.'}
          </p>
        </div>
      )}
    </div>
  );
}