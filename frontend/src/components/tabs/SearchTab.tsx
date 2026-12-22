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
          className="bg-amber-400/20 text-amber-200 font-semibold px-1 rounded border border-amber-400/30"
        >
          {part}
        </mark>
      ) : (
        <span key={idx}>{part}</span>
      )
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent">
      {/* Search Controls Header */}
      <div className="p-4 border-b border-white/[0.06] bg-[#13151A]/40 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/12 border border-cyan-400/20 flex items-center justify-center shrink-0">
              <Search className="w-4 h-4 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold text-[#ECEEF2] truncate">
                {lang === 'ar'
                  ? 'محرك البحث الحرفي الفوري'
                  : lang === 'fr'
                    ? 'Recherche exacte par mot-clé'
                    : 'Exact Keyword & Phrase Finder'}
              </h3>
              <p className="text-[11px] text-[#7E8594] truncate">
                {lang === 'ar'
                  ? 'اعثر على كل الصفحات التي وردت فيها كلمة أو عبارة بدقة وانتقل إليها فوراً.'
                  : lang === 'fr'
                    ? 'Repérez chaque occurrence exacte dans vos pages et accédez à la source.'
                    : 'Locate every exact occurrence across pages and jump straight to the source.'}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center bg-[#0E1015]/80 p-0.5 rounded-full border border-white/[0.07] shrink-0">
            <button
              type="button"
              onClick={() => setSearchScope('single')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                searchScope !== 'all'
                  ? 'bg-white/[0.1] text-[#ECEEF2] border border-white/[0.1]'
                  : 'text-[#7E8594] hover:text-[#ECEEF2]'
              }`}
            >
              <FileText className="w-3 h-3" />
              <span>{t.scopeSingle}</span>
            </button>
            <button
              type="button"
              onClick={() => setSearchScope('all')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                searchScope === 'all'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/25'
                  : 'text-[#7E8594] hover:text-[#ECEEF2]'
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
                  ? 'اكتب كلمة، مصطلحاً، أو عبارة للبحث الحرفي...'
                  : lang === 'fr'
                    ? 'Saisissez un mot exact, terme ou expression...'
                    : 'Enter an exact word, term, or phrase...'
              }
              className="w-full ps-3.5 pe-9 py-2 rounded-xl bg-[#0E1015]/85 border border-white/[0.08] text-xs text-[#ECEEF2] placeholder-[#666D7A] focus:outline-none focus:border-cyan-400/50 transition"
            />
            {keywordQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[#666D7A] hover:text-[#ECEEF2] transition cursor-pointer"
                aria-label={lang === 'ar' ? 'مسح البحث' : lang === 'fr' ? 'Effacer' : 'Clear search'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={!keywordQuery.trim() || isSearchingKeywords}
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cyan-400/90 hover:bg-cyan-300 disabled:opacity-40 text-[#0B0C0F] text-xs font-semibold transition cursor-pointer"
          >
            {isSearchingKeywords ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>{lang === 'ar' ? 'بحث' : lang === 'fr' ? 'Rechercher' : 'Find'}</span>
          </button>
        </form>

        {lastSearchedTerm && !isSearchingKeywords && (
          <div className="pt-0.5 flex items-center justify-between text-[11.5px] text-[#969CA8]">
            <span>
              {lang === 'ar'
                ? `تم العثور على ${totalExactOccurrences} تطابق في ${exactResults.length} صفحة لـ «${lastSearchedTerm}»`
                : lang === 'fr'
                  ? `${totalExactOccurrences} occurrence${totalExactOccurrences > 1 ? 's' : ''} trouvée${totalExactOccurrences > 1 ? 's' : ''} sur ${exactResults.length} page${exactResults.length > 1 ? 's' : ''} pour « ${lastSearchedTerm} »`
                  : `Found ${totalExactOccurrences} match${totalExactOccurrences === 1 ? '' : 'es'} across ${exactResults.length} page${exactResults.length === 1 ? '' : 's'} for "${lastSearchedTerm}"`}
            </span>
          </div>
        )}
      </div>

      {/* Results Area */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
        {exactResults.length > 0 ? (
          <div className="max-w-[74ch] mx-auto space-y-2.5 pb-6">
            {exactResults.map((res, rIdx) => {
              const shortDoc = res.document_title.replace(/\.pdf$/i, '');
              const isOtherDoc = res.document_id !== selectedDoc.id;
              return (
                <div
                  key={rIdx}
                  onClick={() => onJumpToDocumentAndPage(res.document_id, res.page_number)}
                  dir="auto"
                  className="group p-4 rounded-2xl bg-[#171A21] hover:bg-[#1C2028] border border-white/[0.06] hover:border-cyan-400/30 transition-all cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                          isOtherDoc
                            ? 'bg-amber-500/12 text-amber-200 border-amber-400/25'
                            : 'bg-cyan-500/12 text-cyan-200 border-cyan-400/25'
                        }`}
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>
                          {t.sourceRef}: {res.page_number}
                        </span>
                      </span>
                      <span className="text-[11.5px] font-medium text-[#969CA8] truncate">
                        {shortDoc}
                      </span>
                    </div>
                    <span className="shrink-0 text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.06] text-amber-200">
                      {lang === 'ar'
                        ? `${res.match_count} تطابق`
                        : lang === 'fr'
                          ? `${res.match_count} résultat${res.match_count > 1 ? 's' : ''}`
                          : `${res.match_count} match${res.match_count > 1 ? 'es' : ''}`}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#DCE0E8] leading-[1.75]">
                    {highlightSearchTerm(res.snippet, lastSearchedTerm)}
                  </p>
                </div>
              );
            })}
          </div>
        ) : lastSearchedTerm && !isSearchingKeywords ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-1.5">
            <p className="text-[13.5px] font-semibold text-[#ECEEF2]">
              {lang === 'ar'
                ? `لا توجد نتائج مطابقة للعبارة «${lastSearchedTerm}»`
                : lang === 'fr'
                  ? `Aucun résultat exact pour « ${lastSearchedTerm} »`
                  : `No exact matches found for "${lastSearchedTerm}"`}
            </p>
            <p className="text-xs text-[#7E8594]">
              {lang === 'ar'
                ? 'جرّب البحث بكلمة مفردة أو التبديل إلى نطاق «كل الخزنة».'
                : lang === 'fr'
                  ? 'Essayez un mot plus court ou basculez sur « Tout le coffre ».'
                  : 'Try a shorter keyword or switch scope to "All Vault".'}
            </p>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/12 border border-cyan-400/20 flex items-center justify-center mb-3.5">
              <Search className="w-6 h-6 text-cyan-300" />
            </div>
            <h4 className="text-[14px] font-semibold text-[#ECEEF2] mb-1.5">
              {lang === 'ar'
                ? 'ابحث عن أي لفظ أو مصطلح في ثوانٍ'
                : lang === 'fr'
                  ? 'Trouvez n’importe quel terme instantanément'
                  : 'Search any exact word or phrase in milliseconds'}
            </h4>
            <p className="text-xs text-[#7E8594] max-w-md leading-relaxed">
              {lang === 'ar'
                ? 'انقر على أي نتيجة للانتقال فوراً إلى رقم الصفحة داخل عارض المستند.'
                : lang === 'fr'
                  ? 'Cliquez sur un résultat pour ouvrir directement la page correspondante.'
                  : 'Click any result card to jump straight to that page in the viewer.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
