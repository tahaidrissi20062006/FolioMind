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
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  contrasting: {
    labelAr: 'مغاير',
    labelFr: 'Contraste',
    labelEn: 'Contrasting',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  nuance: {
    labelAr: 'تفصيل وتقييد',
    labelFr: 'Nuance',
    labelEn: 'Nuance',
    cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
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
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-dot-grid">
      {/* Query & Scope Bar */}
      <div className="p-3.5 border-b border-white/[0.07] bg-black/25 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Scale className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white">{t.compareTitle}</h3>
              <p className="text-[11px] text-slate-400">{t.compareDesc}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-black/40 p-0.5 rounded-lg border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setSearchScope('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                searchScope === 'all'
                  ? 'bg-amber-500 text-slate-950 font-bold'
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
            className="w-full px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <input
              type="text"
              dir="auto"
              value={targetA}
              onChange={(e) => setTargetA(e.target.value)}
              placeholder={t.compareSideAPlaceholder}
              disabled={isComparing}
              className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              dir="auto"
              value={targetB}
              onChange={(e) => setTargetB(e.target.value)}
              placeholder={t.compareSideBPlaceholder}
              disabled={isComparing}
              className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
            <button
              type="submit"
              disabled={isComparing || !compareQuery.trim()}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-45 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition cursor-pointer shrink-0"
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
            <div className="flex items-center gap-1">
              {(['all', 'supporting', 'contrasting', 'nuance'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStanceFilter(st)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer ${
                    stanceFilter === st
                      ? 'bg-white/15 text-white border-white/30'
                      : 'bg-white/[0.03] text-slate-400 border-white/[0.07] hover:text-white'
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
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-[11px] text-cyan-200 cursor-pointer"
              >
                <Download className="w-3 h-3" />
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
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-[11px] text-sky-200 cursor-pointer"
              >
                <FileText className="w-3 h-3" />
                <span>Word</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportAsPdf(comparisonResult.title, markdownReport, lang)
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-[11px] text-violet-200 cursor-pointer"
              >
                <FileText className="w-3 h-3" />
                <span>PDF</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Results Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
        {!comparisonResult ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-violet-500/20 border border-white/10 flex items-center justify-center mb-4">
              <Scale className="w-7 h-7 text-amber-300" />
            </div>
            <h4 className="text-base font-bold text-white mb-1.5">{t.compareTitle}</h4>
            <p className="text-xs text-slate-400 max-w-md leading-relaxed">
              {t.compareDesc}
            </p>
          </div>
        ) : (
          <>
            {/* Overview Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-violet-500/10 to-cyan-500/10 border border-amber-400/30">
              <h3 className="text-sm font-extrabold text-white mb-1" dir="auto">
                {comparisonResult.title}
              </h3>
              {comparisonResult.overview && (
                <p className="text-xs text-slate-200/90 leading-relaxed" dir="auto">
                  {comparisonResult.overview}
                </p>
              )}
            </div>

            {/* Structured Comparison Rows */}
            <div className="space-y-3">
              {comparisonResult.comparison_rows.map((row) => (
                <div
                  key={row.id}
                  className="p-3.5 rounded-2xl bg-white/[0.025] border border-white/[0.08] space-y-2.5"
                >
                  <div className="text-xs font-bold text-amber-300" dir="auto">
                    {row.dimension}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-cyan-500/[0.06] border border-cyan-500/20">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className="text-[11px] font-semibold text-cyan-200 truncate"
                          dir="auto"
                        >
                          {row.doc_a}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleJump(row.doc_a, row.page_a)}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-[10px] font-bold text-cyan-200 cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>
                            {t.sourceRef} {row.page_a}
                          </span>
                        </button>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed" dir="auto">
                        {row.item_a_summary}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-violet-500/[0.06] border border-violet-500/20">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className="text-[11px] font-semibold text-violet-200 truncate"
                          dir="auto"
                        >
                          {row.doc_b}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleJump(row.doc_b, row.page_b)}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-500/20 hover:bg-violet-500/30 text-[10px] font-bold text-violet-200 cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>
                            {t.sourceRef} {row.page_b}
                          </span>
                        </button>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed" dir="auto">
                        {row.item_b_summary}
                      </p>
                    </div>
                  </div>

                  {row.synthesis && (
                    <p
                      className="text-[11px] text-slate-300 bg-black/30 px-3 py-2 rounded-xl border border-white/[0.05]"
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
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold text-white flex items-center gap-2">
                  <Scale className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t.evidenceMatrixTitle}</span>
                </h4>

                <div className="space-y-2">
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
                        className="p-3 rounded-xl bg-[#0D101B] border border-white/[0.08] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${badge.cls}`}
                            >
                              {stanceText}
                            </span>
                            <span className="text-xs font-bold text-white truncate" dir="auto">
                              {ev.claim}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleJump(ev.document_title, ev.page_number)}
                            className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.06] hover:bg-amber-500/20 border border-white/[0.1] text-[10px] font-bold text-amber-200 cursor-pointer"
                          >
                            <BookOpen className="w-3 h-3" />
                            <span>
                              {ev.document_title} · {t.sourceRef} {ev.page_number}
                            </span>
                          </button>
                        </div>

                        {ev.quote && (
                          <blockquote
                            className="text-[11px] text-slate-300 border-s-2 border-amber-400/50 ps-2.5 leading-relaxed"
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
          </>
        )}
      </div>
    </div>
  );
}