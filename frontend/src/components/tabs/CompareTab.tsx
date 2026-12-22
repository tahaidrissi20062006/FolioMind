import { useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Loader2,
  Scale,
  Sparkles,
} from 'lucide-react';
import type {
  ComparisonResult,
  DocumentItem,
  LangCode,
  SearchScope,
} from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import {
  downloadMarkdownFile,
  exportAsDocx,
  exportAsPdf,
} from '../../utils/exportUtils';

interface CompareTabProps {
  t: TranslationSchema;
  lang: LangCode;
  selectedDoc: DocumentItem;
  searchScope: SearchScope;
  setSearchScope: (scope: SearchScope) => void;
  compareQuery: string;
  setCompareQuery: (q: string) => void;
  targetA: string;
  setTargetA: (val: string) => void;
  targetB: string;
  setTargetB: (val: string) => void;
  comparisonResult: ComparisonResult | null;
  isComparing: boolean;
  findDocByTitle: (rawTitle: string) => DocumentItem | undefined;
  onRunComparison: () => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
}

const STANCE_BADGE: Record<
  string,
  { labelAr: string; labelFr: string; labelEn: string; cls: string }
> = {
  supporting: {
    labelAr: 'داعم',
    labelFr: 'Appui',
    labelEn: 'Supporting',
    cls: 'bg-emerald-500/12 text-emerald-300 border-emerald-400/25',
  },
  contrasting: {
    labelAr: 'مغاير',
    labelFr: 'Contraste',
    labelEn: 'Contrasting',
    cls: 'bg-amber-500/12 text-amber-300 border-amber-400/25',
  },
  nuance: {
    labelAr: 'تفصيل وتقييد',
    labelFr: 'Nuance',
    labelEn: 'Nuance',
    cls: 'bg-sky-500/12 text-sky-300 border-sky-400/25',
  },
};

export function CompareTab({
  t,
  lang,
  selectedDoc,
  searchScope,
  setSearchScope,
  compareQuery,
  setCompareQuery,
  targetA,
  setTargetA,
  targetB,
  setTargetB,
  comparisonResult,
  isComparing,
  findDocByTitle,
  onRunComparison,
  onJumpToDocumentAndPage,
}: CompareTabProps) {
  const [stanceFilter, setStanceFilter] = useState<
    'all' | 'supporting' | 'contrasting' | 'nuance'
  >('all');

  const handleJump = (docTitle: string | undefined, page: number) => {
    const target = docTitle ? findDocByTitle(docTitle) : undefined;
    onJumpToDocumentAndPage(target?.id, page);
  };

  const markdownReport = useMemo(() => {
    if (!comparisonResult) return '';
    const lines: string[] = [
      `# ${comparisonResult.title}`,
      '',
      comparisonResult.overview,
      '',
      '## Comparison Table',
      '',
    ];
    for (const r of comparisonResult.comparison_rows) {
      lines.push(`### ${r.dimension}`);
      lines.push(`- **A (${r.doc_a}, ${t.sourceRef} ${r.page_a}):** ${r.item_a_summary}`);
      lines.push(`- **B (${r.doc_b}, ${t.sourceRef} ${r.page_b}):** ${r.item_b_summary}`);
      if (r.synthesis) lines.push(`- **Synthesis:** ${r.synthesis}`);
      lines.push('');
    }
    lines.push(`## ${t.evidenceMatrixTitle}`, '');
    for (const ev of comparisonResult.evidence_items) {
      lines.push(
        `- **[${ev.document_title}, ${t.sourceRef} ${ev.page_number}]** (${ev.stance}) — ${ev.claim}: "${ev.quote}"`
      );
    }
    return lines.join('\n');
  }, [comparisonResult, t]);

  const filteredEvidence = useMemo(() => {
    if (!comparisonResult) return [];
    if (stanceFilter === 'all') return comparisonResult.evidence_items;
    return comparisonResult.evidence_items.filter((e) => e.stance === stanceFilter);
  }, [comparisonResult, stanceFilter]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent">
      {/* Controls Header */}
      <div className="p-4 border-b border-white/[0.06] bg-[#13151A]/40 space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/12 border border-amber-400/20 flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold text-[#ECEEF2] truncate">
                {t.compareTitle}
              </h3>
              <p className="text-[11px] text-[#7E8594] truncate">{t.compareDesc}</p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 bg-[#0E1015]/80 p-0.5 rounded-full border border-white/[0.07] shrink-0">
            <button
              type="button"
              onClick={() => setSearchScope('all')}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                searchScope === 'all'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/25'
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

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRunComparison();
          }}
          className="space-y-2"
        >
          <input
            type="text"
            dir="auto"
            value={compareQuery}
            onChange={(e) => setCompareQuery(e.target.value)}
            placeholder={t.compareQueryPlaceholder}
            disabled={isComparing}
            className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015]/85 border border-white/[0.08] text-xs text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none focus:border-amber-400/50 transition"
          />

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <input
              type="text"
              dir="auto"
              value={targetA}
              onChange={(e) => setTargetA(e.target.value)}
              placeholder={t.compareSideAPlaceholder}
              disabled={isComparing}
              className="flex-1 min-w-[120px] px-3 py-2 rounded-xl bg-[#0E1015]/70 border border-white/[0.07] text-[11.5px] text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none focus:border-sky-400/45 transition"
            />
            <input
              type="text"
              dir="auto"
              value={targetB}
              onChange={(e) => setTargetB(e.target.value)}
              placeholder={t.compareSideBPlaceholder}
              disabled={isComparing}
              className="flex-1 min-w-[120px] px-3 py-2 rounded-xl bg-[#0E1015]/70 border border-white/[0.07] text-[11.5px] text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none focus:border-indigo-400/45 transition"
            />
            <button
              type="submit"
              disabled={isComparing || !compareQuery.trim()}
              className="px-4 py-2 rounded-full bg-amber-400/90 hover:bg-amber-300 disabled:opacity-40 text-[#0B0C0F] font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0"
            >
              {isComparing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t.compareGeneratingBtn}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.compareBtn}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {comparisonResult && (
          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
            <div className="flex items-center gap-1 flex-wrap">
              {(['all', 'supporting', 'contrasting', 'nuance'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStanceFilter(st)}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium border transition cursor-pointer ${
                    stanceFilter === st
                      ? 'bg-white/[0.1] text-[#ECEEF2] border-white/[0.18]'
                      : 'bg-white/[0.02] text-[#7E8594] border-white/[0.06] hover:text-[#ECEEF2]'
                  }`}
                >
                  {st === 'all'
                    ? lang === 'ar'
                      ? 'كل الأدلة'
                      : lang === 'fr'
                        ? 'Toutes'
                        : 'All'
                    : lang === 'ar'
                      ? STANCE_BADGE[st].labelAr
                      : lang === 'fr'
                        ? STANCE_BADGE[st].labelFr
                        : STANCE_BADGE[st].labelEn}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  downloadMarkdownFile(
                    `${selectedDoc.title.replace(/\.pdf$/i, '')}-comparison.md`,
                    markdownReport
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[11px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <Download className="w-3 h-3 text-cyan-300" />
                <span>.md</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportAsDocx(
                    comparisonResult.title,
                    markdownReport,
                    `${selectedDoc.title.replace(/\.pdf$/i, '')}-comparison.docx`,
                    lang
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[11px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-sky-300" />
                <span>Word</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportAsPdf(comparisonResult.title, markdownReport, lang)
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[11px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-indigo-300" />
                <span>PDF</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Results Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
        {!comparisonResult ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/12 border border-amber-400/20 flex items-center justify-center mb-3.5">
              <Scale className="w-6 h-6 text-amber-300" />
            </div>
            <h4 className="text-[14px] font-semibold text-[#ECEEF2] mb-1.5">
              {t.compareTitle}
            </h4>
            <p className="text-xs text-[#7E8594] max-w-md leading-relaxed">
              {t.compareDesc}
            </p>
          </div>
        ) : (
          <div className="max-w-[78ch] mx-auto space-y-4 pb-6">
            {/* Overview Card */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#1A1D24] border border-amber-400/20 space-y-1.5">
              <h3 className="text-[14.5px] font-semibold text-[#ECEEF2]" dir="auto">
                {comparisonResult.title}
              </h3>
              {comparisonResult.overview && (
                <p className="text-[12.5px] text-[#B8BEC9] leading-relaxed" dir="auto">
                  {comparisonResult.overview}
                </p>
              )}
            </div>

            {/* Comparison Rows */}
            <div className="space-y-3">
              {comparisonResult.comparison_rows.map((row) => (
                <div
                  key={row.id}
                  className="p-4 rounded-2xl bg-[#171A21] border border-white/[0.06] space-y-3"
                >
                  <div className="text-[12.5px] font-semibold text-amber-200" dir="auto">
                    {row.dimension}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <div className="p-3.5 rounded-xl bg-sky-500/[0.05] border border-sky-400/15">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className="text-[11px] font-medium text-sky-200 truncate"
                          dir="auto"
                        >
                          {row.doc_a}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleJump(row.doc_a, row.page_a)}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/25 text-[10px] font-medium text-sky-200 transition cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>
                            {t.sourceRef} {row.page_a}
                          </span>
                        </button>
                      </div>
                      <p className="text-[12.5px] text-[#DCE0E8] leading-relaxed" dir="auto">
                        {row.item_a_summary}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-indigo-500/[0.05] border border-indigo-400/15">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className="text-[11px] font-medium text-[#B8C2FF] truncate"
                          dir="auto"
                        >
                          {row.doc_b}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleJump(row.doc_b, row.page_b)}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/25 text-[10px] font-medium text-[#B8C2FF] transition cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>
                            {t.sourceRef} {row.page_b}
                          </span>
                        </button>
                      </div>
                      <p className="text-[12.5px] text-[#DCE0E8] leading-relaxed" dir="auto">
                        {row.item_b_summary}
                      </p>
                    </div>
                  </div>

                  {row.synthesis && (
                    <p
                      className="text-[11.5px] text-[#969CA8] bg-[#0E1015]/70 px-3.5 py-2.5 rounded-xl border border-white/[0.05] leading-relaxed"
                      dir="auto"
                    >
                      {row.synthesis}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Cited Evidence Matrix */}
            {filteredEvidence.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <h4 className="text-[12.5px] font-semibold text-[#ECEEF2] flex items-center gap-2 px-1">
                  <Scale className="w-3.5 h-3.5 text-amber-300" />
                  <span>{t.evidenceMatrixTitle}</span>
                </h4>

                <div className="space-y-2.5">
                  {filteredEvidence.map((ev) => {
                    const badge = STANCE_BADGE[ev.stance] || STANCE_BADGE.supporting;
                    const stanceText =
                      lang === 'ar'
                        ? badge.labelAr
                        : lang === 'fr'
                          ? badge.labelFr
                          : badge.labelEn;

                    return (
                      <div
                        key={ev.id}
                        className="p-3.5 rounded-2xl bg-[#171A21] border border-white/[0.06] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-medium shrink-0 ${badge.cls}`}
                            >
                              {stanceText}
                            </span>
                            <span
                              className="text-[12.5px] font-medium text-[#ECEEF2] truncate"
                              dir="auto"
                            >
                              {ev.claim}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleJump(ev.document_title, ev.page_number)}
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#8C9BFF]/12 hover:bg-[#8C9BFF]/22 border border-[#8C9BFF]/25 text-[10px] font-medium text-[#B8C2FF] transition cursor-pointer"
                          >
                            <BookOpen className="w-3 h-3" />
                            <span>
                              {ev.document_title} · {t.sourceRef} {ev.page_number}
                            </span>
                          </button>
                        </div>

                        {ev.quote && (
                          <blockquote
                            className="text-[12px] text-[#B8BEC9] border-s-2 border-amber-400/45 ps-3 py-0.5 leading-relaxed"
                            dir="auto"
                          >
                            {ev.quote}
                          </blockquote>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
