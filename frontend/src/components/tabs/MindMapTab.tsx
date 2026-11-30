import { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Minimize2,
  Network,
  RefreshCw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  DocumentItem,
  LangCode,
  MindMapBranch,
  MindMapLeaf,
  MindMapTree,
  SearchScope,
} from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import { downloadMarkdownFile, exportAsDocx } from '../../utils/exportUtils';

const BRANCH_STYLES: Record<
  string,
  {
    border: string;
    bg: string;
    badge: string;
    dot: string;
    line: string;
  }
> = {
  violet: {
    border: 'border-violet-500/40',
    bg: 'bg-violet-500/10',
    badge: 'bg-violet-500/20 text-violet-200 border-violet-400/40',
    dot: 'bg-violet-400',
    line: 'border-violet-500/35',
  },
  cyan: {
    border: 'border-cyan-500/40',
    bg: 'bg-cyan-500/10',
    badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
    dot: 'bg-cyan-400',
    line: 'border-cyan-500/35',
  },
  emerald: {
    border: 'border-emerald-500/40',
    bg: 'bg-emerald-500/10',
    badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
    dot: 'bg-emerald-400',
    line: 'border-emerald-500/35',
  },
  amber: {
    border: 'border-amber-500/40',
    bg: 'bg-amber-500/10',
    badge: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
    dot: 'bg-amber-400',
    line: 'border-amber-500/35',
  },
  rose: {
    border: 'border-rose-500/40',
    bg: 'bg-rose-500/10',
    badge: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
    dot: 'bg-rose-400',
    line: 'border-rose-500/35',
  },
  indigo: {
    border: 'border-indigo-500/40',
    bg: 'bg-indigo-500/10',
    badge: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40',
    dot: 'bg-indigo-400',
    line: 'border-indigo-500/35',
  },
};

interface SelectedNodeInfo {
  title: string;
  summary: string;
  pageNumber?: number;
  documentTitle?: string;
}

interface MindMapTabProps {
  t: TranslationSchema;
  lang: LangCode;
  selectedDoc: DocumentItem;
  searchScope: SearchScope;
  mindMapTree: MindMapTree | null;
  mindMapTopic: string;
  setMindMapTopic: (topic: string) => void;
  isGeneratingMindMap: boolean;
  findDocByTitle: (rawTitle: string) => DocumentItem | undefined;
  onGenerateMindMap: () => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
}

export function MindMapTab({
  t,
  lang,
  selectedDoc,
  searchScope,
  mindMapTree,
  mindMapTopic,
  setMindMapTopic,
  isGeneratingMindMap,
  findDocByTitle,
  onGenerateMindMap,
  onJumpToDocumentAndPage,
}: MindMapTabProps) {
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [zoom, setZoom] = useState<number>(100);
  const [activeNode, setActiveNode] = useState<SelectedNodeInfo | null>(null);

  const toggleBranch = (branchId: string) => {
    setCollapsedIds((prev) => ({ ...prev, [branchId]: !prev[branchId] }));
  };

  const handleExpandAll = () => setCollapsedIds({});

  const handleCollapseAll = () => {
    if (!mindMapTree) return;
    const next: Record<string, boolean> = {};
    for (const b of mindMapTree.branches) {
      next[b.id] = true;
    }
    setCollapsedIds(next);
  };

  const markdownOutline = useMemo(() => {
    if (!mindMapTree) return '';
    const lines: string[] = [
      `# ${mindMapTree.title}`,
      '',
      mindMapTree.summary ? `> ${mindMapTree.summary}` : '',
      '',
    ];
    for (const b of mindMapTree.branches) {
      lines.push(`## ${b.title} (${t.sourceRef} ${b.page_number})`);
      if (b.summary) lines.push(b.summary);
      for (const c of b.children) {
        lines.push(`- **${c.title}** (${t.sourceRef} ${c.page_number}): ${c.summary}`);
      }
      lines.push('');
    }
    return lines.join('\n');
  }, [mindMapTree, t.sourceRef]);

  const handleExportSvg = () => {
    if (!mindMapTree) return;
    const width = 1100;
    const rowHeight = 36;
    let totalRows = 3;
    for (const b of mindMapTree.branches) {
      totalRows += 1 + b.children.length;
    }
    const height = Math.max(420, totalRows * rowHeight + 80);

    const escapeXml = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const colorHex: Record<string, string> = {
      violet: '#8b5cf6',
      cyan: '#06b6d4',
      emerald: '#10b981',
      amber: '#f59e0b',
      rose: '#f43f5e',
      indigo: '#6366f1',
    };

    const elements: string[] = [
      `<rect width="100%" height="100%" fill="#0B0D15" rx="16"/>`,
      `<rect x="40" y="36" width="320" height="58" rx="14" fill="#1e1b4b" stroke="#8b5cf6" stroke-width="2"/>`,
      `<text x="200" y="70" fill="#ffffff" font-family="sans-serif" font-size="15" font-weight="bold" text-anchor="middle">${escapeXml(
        mindMapTree.title.slice(0, 36)
      )}</text>`,
    ];

    let curY = 40;
    for (const b of mindMapTree.branches) {
      const hex = colorHex[b.color] || '#8b5cf6';
      const branchY = curY;
      elements.push(
        `<path d="M 360 65 C 400 65, 400 ${branchY + 18}, 430 ${branchY + 18}" fill="none" stroke="${hex}" stroke-width="2"/>`,
        `<rect x="430" y="${branchY}" width="290" height="34" rx="10" fill="#131726" stroke="${hex}" stroke-width="1.5"/>`,
        `<text x="444" y="${branchY + 21}" fill="#f8fafc" font-family="sans-serif" font-size="13" font-weight="bold">${escapeXml(
          `${b.title.slice(0, 30)} [p.${b.page_number}]`
        )}</text>`
      );

      let childY = branchY;
      for (const c of b.children) {
        elements.push(
          `<path d="M 720 ${branchY + 18} C 745 ${branchY + 18}, 745 ${childY + 15}, 770 ${childY + 15}" fill="none" stroke="${hex}" stroke-opacity="0.65" stroke-width="1.5"/>`,
          `<rect x="770" y="${childY}" width="290" height="28" rx="8" fill="#0f1320" stroke="#334155" stroke-width="1"/>`,
          `<text x="782" y="${childY + 18}" fill="#cbd5e1" font-family="sans-serif" font-size="12">${escapeXml(
            `${c.title.slice(0, 32)} [p.${c.page_number}]`
          )}</text>`
        );
        childY += rowHeight;
      }
      curY = Math.max(branchY + rowHeight + 10, childY + 12);
    }

    const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${elements.join(
      ''
    )}</svg>`;
    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedDoc.title.replace(/\.pdf$/i, '')}-mindmap.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleJumpNode = (docTitle: string | undefined, page: number) => {
    const targetDoc = docTitle ? findDocByTitle(docTitle) : undefined;
    onJumpToDocumentAndPage(targetDoc?.id, page);
  };

  const renderBranch = (branch: MindMapBranch) => {
    const style = BRANCH_STYLES[branch.color] || BRANCH_STYLES.violet;
    const isCollapsed = !!collapsedIds[branch.id];

    return (
      <div
        key={branch.id}
        className={`rounded-2xl border ${style.border} ${style.bg} p-3.5 transition-all`}
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => toggleBranch(branch.id)}
            className="flex items-center gap-2 text-start flex-1 min-w-0 cursor-pointer"
          >
            <span className={`w-2.5 h-2.5 rounded-full ${style.dot} shrink-0`} />
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-300 shrink-0" />
            )}
            <span
              onClick={(e) => {
                e.stopPropagation();
                setActiveNode({
                  title: branch.title,
                  summary: branch.summary,
                  pageNumber: branch.page_number,
                  documentTitle: branch.document_title,
                });
              }}
              className="text-sm font-bold text-white hover:underline truncate"
              dir="auto"
            >
              {branch.title}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleJumpNode(branch.document_title, branch.page_number)}
            title={t.jumpTooltip}
            className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold hover:brightness-125 transition cursor-pointer ${style.badge}`}
          >
            <BookOpen className="w-3 h-3" />
            <span>
              {t.sourceRef} {branch.page_number}
            </span>
          </button>
        </div>

        {branch.summary && (
          <p className="text-xs text-slate-300/90 mt-1.5 ps-6 leading-relaxed" dir="auto">
            {branch.summary}
          </p>
        )}

        {!isCollapsed && branch.children.length > 0 && (
          <div className={`mt-3 ms-4 ps-3.5 border-s-2 ${style.line} space-y-2`}>
            {branch.children.map((leaf: MindMapLeaf) => (
              <div
                key={leaf.id}
                onClick={() =>
                  setActiveNode({
                    title: leaf.title,
                    summary: leaf.summary,
                    pageNumber: leaf.page_number,
                    documentTitle: leaf.document_title,
                  })
                }
                className="group p-2.5 rounded-xl bg-[#0B0D15]/75 hover:bg-[#111524] border border-white/[0.07] hover:border-white/20 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <GitBranch className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-300 shrink-0" />
                    <span className="text-xs font-semibold text-slate-100 truncate" dir="auto">
                      {leaf.title}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleJumpNode(leaf.document_title, leaf.page_number);
                    }}
                    title={t.jumpTooltip}
                    className="shrink-0 px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-cyan-500/25 text-[10px] font-semibold text-cyan-300 transition cursor-pointer"
                  >
                    {t.sourceRef} {leaf.page_number}
                  </button>
                </div>
                {leaf.summary && (
                  <p className="text-[11px] text-slate-400 mt-1 ps-5 leading-relaxed" dir="auto">
                    {leaf.summary}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-dot-grid">
      {/* Top Controls & Generator Bar */}
      <div className="p-3.5 border-b border-white/[0.07] bg-black/25 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
              <Network className="w-4 h-4 text-violet-300" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white">{t.mindMapTitle}</h3>
              <p className="text-[11px] text-slate-400">{t.mindMapDesc}</p>
            </div>
          </div>

          {mindMapTree && (
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={handleExpandAll}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11px] text-slate-300 cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                <span>{t.mindMapExpandAll}</span>
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11px] text-slate-300 cursor-pointer"
              >
                <Minimize2 className="w-3 h-3" />
                <span>{t.mindMapCollapseAll}</span>
              </button>
              <div className="inline-flex items-center bg-black/40 border border-white/[0.08] rounded-lg px-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(75, z - 10))}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <ZoomOut className="w-3 h-3" />
                </button>
                <span className="text-[10px] font-mono text-slate-300 px-1">{zoom}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(125, z + 10))}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <ZoomIn className="w-3 h-3" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleExportSvg}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/30 text-[11px] text-fuchsia-200 cursor-pointer"
                title="Download visual SVG diagram"
              >
                <ImageIcon className="w-3 h-3" />
                <span>SVG</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadMarkdownFile(
                    `${selectedDoc.title.replace(/\.pdf$/i, '')}-mindmap.md`,
                    markdownOutline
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
                    mindMapTree.title,
                    markdownOutline,
                    `${selectedDoc.title.replace(/\.pdf$/i, '')}-mindmap.docx`,
                    lang
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-[11px] text-sky-200 cursor-pointer"
              >
                <FileText className="w-3 h-3" />
                <span>Word</span>
              </button>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onGenerateMindMap();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            dir="auto"
            value={mindMapTopic}
            onChange={(e) => setMindMapTopic(e.target.value)}
            placeholder={t.mindMapTopicPlaceholder}
            disabled={isGeneratingMindMap}
            className="flex-1 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
          <button
            type="submit"
            disabled={isGeneratingMindMap}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-violet-600/25 transition cursor-pointer shrink-0"
          >
            {isGeneratingMindMap ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t.mindMapGeneratingBtn}</span>
              </>
            ) : (
              <>
                {mindMapTree ? (
                  <RefreshCw className="w-3.5 h-3.5" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{t.mindMapGenerateBtn}</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Interactive Mind Map Canvas */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {!mindMapTree ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-violet-500/20 to-fuchsia-500/20 border border-white/10 flex items-center justify-center mb-4">
              <Network className="w-7 h-7 text-violet-300" />
            </div>
            <h4 className="text-base font-bold text-white mb-1.5">{t.mindMapTitle}</h4>
            <p className="text-xs text-slate-400 max-w-md mb-5 leading-relaxed">
              {t.mindMapDesc}
            </p>
            <button
              type="button"
              disabled={isGeneratingMindMap}
              onClick={onGenerateMindMap}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-violet-600/25 cursor-pointer"
            >
              {isGeneratingMindMap ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.mindMapGeneratingBtn}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {t.mindMapGenerateBtn} (
                    {searchScope === 'all' ? t.scopeAll : t.scopeSingle})
                  </span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div
            style={{ zoom: `${zoom}%` }}
            className="space-y-4 transition-all"
          >
            {/* Central Root Node */}
            <div
              onClick={() =>
                setActiveNode({
                  title: mindMapTree.title,
                  summary: mindMapTree.summary,
                })
              }
              className="p-4 rounded-2xl bg-gradient-to-r from-violet-600/25 via-indigo-600/20 to-cyan-500/20 border border-violet-400/45 shadow-lg cursor-pointer"
            >
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
                <h3 className="text-base font-extrabold text-white" dir="auto">
                  {mindMapTree.title}
                </h3>
              </div>
              {mindMapTree.summary && (
                <p className="text-xs text-slate-200/90 leading-relaxed" dir="auto">
                  {mindMapTree.summary}
                </p>
              )}
            </div>

            {/* Tree Branches */}
            <div className="space-y-3">
              {mindMapTree.branches.map((branch) => renderBranch(branch))}
            </div>
          </div>
        )}
      </div>

      {/* Selected Node Inspector Footer */}
      {activeNode && (
        <div className="p-3 border-t border-violet-500/30 bg-[#0E111D] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white truncate" dir="auto">
                {activeNode.title}
              </span>
              {activeNode.pageNumber && (
                <button
                  type="button"
                  onClick={() =>
                    handleJumpNode(activeNode.documentTitle, activeNode.pageNumber!)
                  }
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[10px] font-bold text-cyan-200 cursor-pointer shrink-0"
                >
                  <BookOpen className="w-3 h-3" />
                  <span>
                    {t.sourceRef} {activeNode.pageNumber}
                  </span>
                </button>
              )}
            </div>
            {activeNode.summary && (
              <p className="text-[11px] text-slate-300 mt-1 line-clamp-2" dir="auto">
                {activeNode.summary}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveNode(null)}
            className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded-lg bg-white/[0.05] cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}