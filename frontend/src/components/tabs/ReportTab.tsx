import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Download,
  Edit3,
  FileText,
  Loader2,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import type {
  DocumentItem,
  LangCode,
  ResearchReport,
  SearchScope,
} from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import {
  downloadMarkdownFile,
  exportAsDocx,
  exportAsPdf,
} from '../../utils/exportUtils';

interface ReportTabProps {
  t: TranslationSchema;
  lang: LangCode;
  selectedDoc: DocumentItem;
  searchScope: SearchScope;
  setSearchScope: (scope: SearchScope) => void;
  reportTopic: string;
  setReportTopic: (topic: string) => void;
  reportStyle: 'academic' | 'executive' | 'literature';
  setReportStyle: (style: 'academic' | 'executive' | 'literature') => void;
  researchReport: ResearchReport | null;
  setResearchReport: (report: ResearchReport | null) => void;
  isGeneratingReport: boolean;
  findDocByTitle: (rawTitle: string) => DocumentItem | undefined;
  onGenerateReport: () => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
}

export function ReportTab({
  t,
  lang,
  selectedDoc,
  searchScope,
  setSearchScope,
  reportTopic,
  setReportTopic,
  reportStyle,
  setReportStyle,
  researchReport,
  setResearchReport,
  isGeneratingReport,
  findDocByTitle,
  onGenerateReport,
  onJumpToDocumentAndPage,
}: ReportTabProps) {
  const [isEditing, setIsEditing] = useState(false);

  const handleJump = (docTitle: string, page: number) => {
    const target = findDocByTitle(docTitle);
    onJumpToDocumentAndPage(target?.id, page);
  };

  const updateSection = (secId: string, field: 'heading' | 'content', value: string) => {
    if (!researchReport) return;
    setResearchReport({
      ...researchReport,
      sections: researchReport.sections.map((s) =>
        s.id === secId ? { ...s, [field]: value } : s
      ),
    });
  };

  const markdownOutput = useMemo(() => {
    if (!researchReport) return '';
    const lines: string[] = [
      `# ${researchReport.title}`,
      '',
      `## ${t.reportAbstractLabel}`,
      researchReport.abstract,
      '',
    ];
    for (const sec of researchReport.sections) {
      lines.push(`## ${sec.heading}`);
      lines.push(sec.content);
      if (sec.citations.length > 0) {
        const citeStr = sec.citations
          .map((c) => `${c.document_title} (${t.sourceRef} ${c.page_number})`)
          .join(' • ');
        lines.push(`> *Sources: ${citeStr}*`);
      }
      lines.push('');
    }
    if (researchReport.conclusion) {
      lines.push(`## ${t.reportConclusionLabel}`);
      lines.push(researchReport.conclusion);
      lines.push('');
    }
    if (researchReport.references.length > 0) {
      lines.push(`## ${t.reportReferencesLabel}`);
      for (const ref of researchReport.references) {
        lines.push(
          `- **${ref.document_title} (${t.sourceRef} ${ref.page_number})**: ${ref.note}`
        );
      }
    }
    return lines.join('\n');
  }, [researchReport, t]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-dot-grid">
      {/* Header & Controls */}
      <div className="p-3.5 border-b border-white/[0.07] bg-black/25 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
              <ScrollText className="w-4 h-4 text-sky-300" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white">{t.reportTitle}</h3>
              <p className="text-[11px] text-slate-400">{t.reportDesc}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-black/40 p-0.5 rounded-lg border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setSearchScope('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                searchScope === 'all'
                  ? 'bg-sky-500 text-slate-950 font-bold'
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
            setIsEditing(false);
            onGenerateReport();
          }}
          className="flex items-center gap-2 flex-wrap sm:flex-nowrap"
        >
          <input
            type="text"
            dir="auto"
            value={reportTopic}
            onChange={(e) => setReportTopic(e.target.value)}
            placeholder={t.reportTopicPlaceholder}
            disabled={isGeneratingReport}
            className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />

          <select
            value={reportStyle}
            onChange={(e) =>
              setReportStyle(e.target.value as 'academic' | 'executive' | 'literature')
            }
            disabled={isGeneratingReport}
            className="px-2.5 py-1.5 rounded-xl bg-[#111524] border border-white/[0.1] text-[11px] text-slate-200 focus:outline-none focus:border-sky-400 cursor-pointer"
          >
            <option value="academic">
              {lang === 'ar' ? 'بحث أكاديمي' : lang === 'fr' ? 'Académique' : 'Academic'}
            </option>
            <option value="executive">
              {lang === 'ar' ? 'تقرير تنفيذي' : lang === 'fr' ? 'Synthèse' : 'Executive'}
            </option>
            <option value="literature">
              {lang === 'ar' ? 'مراجعة أدبيات' : lang === 'fr' ? 'Revue' : 'Literature'}
            </option>
          </select>

          <button
            type="submit"
            disabled={isGeneratingReport || !reportTopic.trim()}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 disabled:opacity-45 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-sky-500/20 transition cursor-pointer shrink-0"
          >
            {isGeneratingReport ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t.reportGeneratingBtn}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.reportGenerateBtn}</span>
              </>
            )}
          </button>
        </form>

        {researchReport && (
          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                isEditing
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                  : 'bg-white/[0.04] border-white/[0.1] text-slate-300 hover:text-white'
              }`}
            >
              {isEditing ? <Check className="w-3 h-3" /> : <Edit3 className="w-3 h-3" />}
              <span>{isEditing ? t.reportDoneEditBtn : t.reportEditBtn}</span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  downloadMarkdownFile(
                    `${selectedDoc.title.replace(/\.pdf$/i, '')}-report.md`,
                    markdownOutput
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
                    researchReport.title,
                    markdownOutput,
                    `${selectedDoc.title.replace(/\.pdf$/i, '')}-report.docx`,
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
                onClick={() => exportAsPdf(researchReport.title, markdownOutput, lang)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-[11px] text-violet-200 cursor-pointer"
              >
                <FileText className="w-3 h-3" />
                <span>PDF</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Report Document Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        {!researchReport ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-500/20 to-indigo-500/20 border border-white/10 flex items-center justify-center mb-4">
              <ScrollText className="w-7 h-7 text-sky-300" />
            </div>
            <h4 className="text-base font-bold text-white mb-1.5">{t.reportTitle}</h4>
            <p className="text-xs text-slate-400 max-w-md leading-relaxed">{t.reportDesc}</p>
          </div>
        ) : (
          <>
            {/* Title & Abstract */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-sky-500/15 via-indigo-500/10 to-violet-500/10 border border-sky-400/30 space-y-2">
              {isEditing ? (
                <input
                  type="text"
                  dir="auto"
                  value={researchReport.title}
                  onChange={(e) =>
                    setResearchReport({ ...researchReport, title: e.target.value })
                  }
                  className="w-full px-2.5 py-1 rounded-lg bg-black/40 border border-white/20 text-sm font-extrabold text-white"
                />
              ) : (
                <h2 className="text-base font-extrabold text-white" dir="auto">
                  {researchReport.title}
                </h2>
              )}

              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                {t.reportAbstractLabel}
              </div>

              {isEditing ? (
                <textarea
                  rows={3}
                  dir="auto"
                  value={researchReport.abstract}
                  onChange={(e) =>
                    setResearchReport({ ...researchReport, abstract: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl bg-black/40 border border-white/20 text-xs text-slate-100 leading-relaxed"
                />
              ) : (
                <p className="text-xs text-slate-200 leading-relaxed" dir="auto">
                  {researchReport.abstract}
                </p>
              )}
            </div>

            {/* Sections */}
            <div className="space-y-3">
              {researchReport.sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="p-4 rounded-2xl bg-white/[0.025] border border-white/[0.08] space-y-2.5"
                >
                  {isEditing ? (
                    <input
                      type="text"
                      dir="auto"
                      value={sec.heading}
                      onChange={(e) => updateSection(sec.id, 'heading', e.target.value)}
                      className="w-full px-2.5 py-1 rounded-lg bg-black/40 border border-white/20 text-xs font-bold text-sky-300"
                    />
                  ) : (
                    <h3 className="text-xs font-extrabold text-sky-300" dir="auto">
                      {idx + 1}. {sec.heading}
                    </h3>
                  )}

                  {isEditing ? (
                    <textarea
                      rows={5}
                      dir="auto"
                      value={sec.content}
                      onChange={(e) => updateSection(sec.id, 'content', e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-black/40 border border-white/20 text-xs text-slate-100 leading-relaxed"
                    />
                  ) : (
                    <p
                      className="text-xs text-slate-200 leading-relaxed whitespace-pre-line"
                      dir="auto"
                    >
                      {sec.content}
                    </p>
                  )}

                  {sec.citations.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      {sec.citations.map((c, cIdx) => (
                        <button
                          key={`${sec.id}-cite-${cIdx}`}
                          type="button"
                          onClick={() => handleJump(c.document_title, c.page_number)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-[10px] font-bold text-sky-200 cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>
                            {c.document_title} · {t.sourceRef} {c.page_number}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Conclusion */}
            {researchReport.conclusion && (
              <div className="p-4 rounded-2xl bg-white/[0.025] border border-white/[0.08] space-y-1.5">
                <h4 className="text-xs font-extrabold text-violet-300">
                  {t.reportConclusionLabel}
                </h4>
                {isEditing ? (
                  <textarea
                    rows={3}
                    dir="auto"
                    value={researchReport.conclusion}
                    onChange={(e) =>
                      setResearchReport({ ...researchReport, conclusion: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-black/40 border border-white/20 text-xs text-slate-100 leading-relaxed"
                  />
                ) : (
                  <p className="text-xs text-slate-200 leading-relaxed" dir="auto">
                    {researchReport.conclusion}
                  </p>
                )}
              </div>
            )}

            {/* References */}
            {researchReport.references.length > 0 && (
              <div className="p-4 rounded-2xl bg-[#0D101B] border border-white/[0.08] space-y-2">
                <h4 className="text-xs font-extrabold text-white">
                  {t.reportReferencesLabel}
                </h4>
                <div className="space-y-1.5">
                  {researchReport.references.map((ref, rIdx) => (
                    <div
                      key={`ref-${rIdx}`}
                      className="flex items-center justify-between gap-2 text-[11px] text-slate-300 bg-white/[0.02] px-3 py-1.5 rounded-xl border border-white/[0.05]"
                    >
                      <span className="truncate" dir="auto">
                        {ref.note || ref.document_title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleJump(ref.document_title, ref.page_number)}
                        className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-[10px] font-bold text-amber-200 cursor-pointer"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>
                          {ref.document_title} · {t.sourceRef} {ref.page_number}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}