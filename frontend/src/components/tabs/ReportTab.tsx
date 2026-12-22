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
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent">
      {/* Header & Controls */}
      <div className="p-4 border-b border-white/[0.06] bg-[#13151A]/40 space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-pink-500/12 border border-pink-400/20 flex items-center justify-center shrink-0">
              <ScrollText className="w-4 h-4 text-pink-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold text-[#ECEEF2] truncate">
                {t.reportTitle}
              </h3>
              <p className="text-[11px] text-[#7E8594] truncate">{t.reportDesc}</p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 bg-[#0E1015]/80 p-0.5 rounded-full border border-white/[0.07] shrink-0">
            <button
              type="button"
              onClick={() => setSearchScope('all')}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                searchScope === 'all'
                  ? 'bg-pink-500/20 text-pink-200 border border-pink-400/25'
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
            className="flex-1 min-w-[160px] px-3.5 py-2 rounded-xl bg-[#0E1015]/85 border border-white/[0.08] text-xs text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none focus:border-pink-400/50 transition"
          />

          <select
            value={reportStyle}
            onChange={(e) =>
              setReportStyle(e.target.value as 'academic' | 'executive' | 'literature')
            }
            disabled={isGeneratingReport}
            className="px-3 py-2 rounded-xl bg-[#171A21] border border-white/[0.08] text-[11.5px] text-[#D7DBE3] focus:outline-none focus:border-pink-400/50 cursor-pointer"
          >
            <option value="academic" className="bg-[#171A21] text-[#ECEEF2]">
              {lang === 'ar' ? 'بحث أكاديمي' : lang === 'fr' ? 'Académique' : 'Academic'}
            </option>
            <option value="executive" className="bg-[#171A21] text-[#ECEEF2]">
              {lang === 'ar' ? 'تقرير تنفيذي' : lang === 'fr' ? 'Synthèse' : 'Executive'}
            </option>
            <option value="literature" className="bg-[#171A21] text-[#ECEEF2]">
              {lang === 'ar' ? 'مراجعة أدبيات' : lang === 'fr' ? 'Revue' : 'Literature'}
            </option>
          </select>

          <button
            type="submit"
            disabled={isGeneratingReport || !reportTopic.trim()}
            className="px-4 py-2 rounded-full bg-[#ECEEF2] hover:bg-white disabled:opacity-40 text-[#0B0C0F] font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0"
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
          <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-medium transition cursor-pointer ${
                isEditing
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                  : 'bg-[#171A21] border-white/[0.08] text-[#B8BEC9] hover:text-white'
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
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <Download className="w-3 h-3 text-cyan-300" />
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
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-sky-300" />
                <span>Word</span>
              </button>
              <button
                type="button"
                onClick={() => exportAsPdf(researchReport.title, markdownOutput, lang)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-indigo-300" />
                <span>PDF</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Report Document Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
        {!researchReport ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-2xl bg-pink-500/12 border border-pink-400/20 flex items-center justify-center mb-3.5">
              <ScrollText className="w-6 h-6 text-pink-300" />
            </div>
            <h4 className="text-[14px] font-semibold text-[#ECEEF2] mb-1.5">
              {t.reportTitle}
            </h4>
            <p className="text-xs text-[#7E8594] max-w-md leading-relaxed">
              {t.reportDesc}
            </p>
          </div>
        ) : (
          <div className="max-w-[74ch] mx-auto space-y-4 pb-8">
            {/* Title & Abstract */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#1A1D24] border border-pink-400/20 space-y-2.5">
              {isEditing ? (
                <input
                  type="text"
                  dir="auto"
                  value={researchReport.title}
                  onChange={(e) =>
                    setResearchReport({ ...researchReport, title: e.target.value })
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-[#0E1015] border border-white/[0.12] text-[15px] font-semibold text-[#ECEEF2] focus:outline-none focus:border-pink-400/50"
                />
              ) : (
                <h2 className="text-[17px] font-semibold tracking-tight text-[#ECEEF2]" dir="auto">
                  {researchReport.title}
                </h2>
              )}

              <div className="text-[10px] font-semibold uppercase tracking-wider text-pink-300/90">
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
                  className="w-full p-3 rounded-xl bg-[#0E1015] border border-white/[0.12] text-[13px] text-[#DCE0E8] leading-relaxed focus:outline-none focus:border-pink-400/50"
                />
              ) : (
                <p className="text-[13.5px] text-[#DCE0E8] leading-[1.8]" dir="auto">
                  {researchReport.abstract}
                </p>
              )}
            </div>

            {/* Sections */}
            <div className="space-y-3">
              {researchReport.sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="p-5 rounded-2xl bg-[#171A21] border border-white/[0.06] space-y-2.5"
                >
                  {isEditing ? (
                    <input
                      type="text"
                      dir="auto"
                      value={sec.heading}
                      onChange={(e) => updateSection(sec.id, 'heading', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-[#0E1015] border border-white/[0.12] text-[13.5px] font-semibold text-pink-200 focus:outline-none focus:border-pink-400/50"
                    />
                  ) : (
                    <h3 className="text-[14px] font-semibold text-[#ECEEF2]" dir="auto">
                      <span className="text-pink-300/90 me-1.5">{idx + 1}.</span>
                      {sec.heading}
                    </h3>
                  )}

                  {isEditing ? (
                    <textarea
                      rows={5}
                      dir="auto"
                      value={sec.content}
                      onChange={(e) => updateSection(sec.id, 'content', e.target.value)}
                      className="w-full p-3 rounded-xl bg-[#0E1015] border border-white/[0.12] text-[13px] text-[#DCE0E8] leading-relaxed focus:outline-none focus:border-pink-400/50"
                    />
                  ) : (
                    <p
                      className="text-[13.5px] text-[#DCE0E8] leading-[1.85] whitespace-pre-line"
                      dir="auto"
                    >
                      {sec.content}
                    </p>
                  )}

                  {sec.citations.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                      {sec.citations.map((c, cIdx) => (
                        <button
                          key={`${sec.id}-cite-${cIdx}`}
                          type="button"
                          onClick={() => handleJump(c.document_title, c.page_number)}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#8C9BFF]/12 hover:bg-[#8C9BFF]/22 border border-[#8C9BFF]/25 text-[10.5px] font-medium text-[#B8C2FF] transition cursor-pointer"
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
              <div className="p-5 rounded-2xl bg-[#171A21] border border-white/[0.06] space-y-2">
                <h4 className="text-[13.5px] font-semibold text-[#9AA8FF]">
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
                    className="w-full p-3 rounded-xl bg-[#0E1015] border border-white/[0.12] text-[13px] text-[#DCE0E8] leading-relaxed focus:outline-none focus:border-[#8C9BFF]/50"
                  />
                ) : (
                  <p className="text-[13.5px] text-[#DCE0E8] leading-[1.85]" dir="auto">
                    {researchReport.conclusion}
                  </p>
                )}
              </div>
            )}

            {/* References */}
            {researchReport.references.length > 0 && (
              <div className="p-5 rounded-2xl bg-[#171A21] border border-white/[0.06] space-y-2.5">
                <h4 className="text-[13px] font-semibold text-[#ECEEF2]">
                  {t.reportReferencesLabel}
                </h4>
                <div className="space-y-2">
                  {researchReport.references.map((ref, rIdx) => (
                    <div
                      key={`ref-${rIdx}`}
                      className="flex items-center justify-between gap-2 text-[12px] text-[#B8BEC9] bg-[#0E1015]/75 px-3.5 py-2 rounded-xl border border-white/[0.05]"
                    >
                      <span className="truncate" dir="auto">
                        {ref.note || ref.document_title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleJump(ref.document_title, ref.page_number)}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/12 hover:bg-amber-500/22 border border-amber-400/25 text-[10.5px] font-medium text-amber-200 transition cursor-pointer"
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
          </div>
        )}
      </div>
    </div>
  );
}
