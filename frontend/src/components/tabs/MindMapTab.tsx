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
    border: 'border-violet-400/25',
    bg: 'bg-[#171A21]',
    badge: 'bg-violet-500/12 text-violet-200 border-violet-400/25',
    dot: 'bg-violet-300',
    line: 'border-violet-400/25',
  },
  cyan: {
    border: 'border-cyan-400/25',
    bg: 'bg-[#171A21]',
    badge: 'bg-cyan-500/12 text-cyan-200 border-cyan-400/25',
    dot: 'bg-cyan-300',
    line: 'border-cyan-400/25',
  },
  emerald: {
    border: 'border-emerald-400/25',
    bg: 'bg-[#171A21]',
    badge: 'bg-emerald-500/12 text-emerald-200 border-emerald-400/25',
    dot: 'bg-emerald-300',
    line: 'border-emerald-400/25',
  },
  amber: {
    border: 'border-amber-400/25',
    bg: 'bg-[#171A21]',
    badge: 'bg-amber-500/12 text-amber-200 border-amber-400/25',
    dot: 'bg-amber-300',
    line: 'border-amber-400/25',
  },
  rose: {
    border: 'border-rose-400/25',
    bg: 'bg-[#171A21]',
    badge: 'bg-rose-500/12 text-rose-200 border-rose-400/25',
    dot: 'bg-rose-300',
    line: 'border-rose-400/25',
  },
  indigo: {
    border: 'border-indigo-400/25',
    bg: 'bg-[#171A21]',
    badge: 'bg-indigo-500/12 text-[#B8C2FF] border-indigo-400/25',
    dot: 'bg-[#8C9BFF]',
    line: 'border-indigo-400/25',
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
    const width = 1120;
    const rowHeight = 38;
    let totalRows = 3;
    for (const b of mindMapTree.branches) {
      totalRows += 1 + b.children.length;
    }
    const height = Math.max(440, totalRows * rowHeight + 80);

    const escapeXml = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const colorHex: Record<string, string> = {
      violet: '#C4B5FD',
      cyan: '#7DD3FC',
      emerald: '#6EE7B7',
      amber: '#FCD34D',
      rose: '#FDA4AF',
      indigo: '#8C9BFF',
    };

    const elements: string[] = [
      `<rect width="100%" height="100%" fill="#0B0C0F" rx="20"/>`,
      `<rect x="40" y="36" width="320" height="60" rx="16" fill="#171A21" stroke="#8C9BFF" stroke-width="1.8"/>`,
      `<text x="200" y="71" fill="#ECEEF2" font-family="Inter, sans-serif" font-size="14.5" font-weight="600" text-anchor="middle">${escapeXml(
        mindMapTree.title.slice(0, 36)
      )}</text>`,
    ];

    let curY = 40;
    for (const b of mindMapTree.branches) {
      const hex = colorHex[b.color] || '#8C9BFF';
      const branchY = curY;
      elements.push(
        `<path d="M 360 66 C 400 66, 400 ${branchY + 18}, 432 ${branchY + 18}" fill="none" stroke="${hex}" stroke-opacity="0.7" stroke-width="1.8"/>`,
        `<rect x="432" y="${branchY}" width="292" height="34" rx="12" fill="#171A21" stroke="${hex}" stroke-opacity="0.65" stroke-width="1.4"/>`,
        `<text x="446" y="${branchY + 21}" fill="#ECEEF2" font-family="Inter, sans-serif" font-size="12.5" font-weight="600">${escapeXml(
          `${b.title.slice(0, 30)} [p.${b.page_number}]`
        )}</text>`
      );

      let childY = branchY;
      for (const c of b.children) {
        elements.push(
          `<path d="M 724 ${branchY + 18} C 750 ${branchY + 18}, 750 ${childY + 15}, 778 ${childY + 15}" fill="none" stroke="${hex}" stroke-opacity="0.4" stroke-width="1.3"/>`,
          `<rect x="778" y="${childY}" width="298" height="30" rx="10" fill="#13151A" stroke="#2D323E" stroke-width="1"/>`,
          `<text x="792" y="${childY + 19}" fill="#B8BEC9" font-family="Inter, sans-serif" font-size="11.5">${escapeXml(
            `${c.title.slice(0, 33)} [p.${c.page_number}]`
          )}</text>`
        );
        childY += rowHeight;
      }
      curY = Math.max(branchY + rowHeight + 12, childY + 14);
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
        className={`rounded-2xl border ${style.border} ${style.bg} p-4 transition-all`}
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => toggleBranch(branch.id)}
            className="flex items-center gap-2 text-start flex-1 min-w-0 cursor-pointer"
          >
            <span className={`w-2 h-2 rounded-full ${style.dot} shrink-0`} />
            {isCollapsed ? (
              <ChevronRight className={`w-4 h-4 text-[#7E8594] shrink-0 ${lang === 'ar' ? 'rotate-180' : ''}`} />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#969CA8] shrink-0" />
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
              className="text-[13.5px] font-semibold text-[#ECEEF2] hover:underline truncate"
              dir="auto"
            >
              {branch.title}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleJumpNode(branch.document_title, branch.page_number)}
            title={t.jumpTooltip}
            className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10.5px] font-medium hover:brightness-110 transition cursor-pointer ${style.badge}`}
          >
            <BookOpen className="w-3 h-3" />
            <span>
              {t.sourceRef} {branch.page_number}
            </span>
          </button>
        </div>

        {branch.summary && (
          <p className="text-[12px] text-[#969CA8] mt-2 ps-6 leading-relaxed" dir="auto">
            {branch.summary}
          </p>
        )}

        {!isCollapsed && branch.children.length > 0 && (
          <div className={`mt-3 ms-4 ps-3.5 border-s ${style.line} space-y-2`}>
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
                className="group p-3 rounded-xl bg-[#0E1015]/75 hover:bg-[#1C2028] border border-white/[0.05] hover:border-white/[0.12] transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <GitBranch className="w-3.5 h-3.5 text-[#666D7A] group-hover:text-violet-300 shrink-0 transition" />
                    <span className="text-[12.5px] font-medium text-[#ECEEF2] truncate" dir="auto">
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
                    className="shrink-0 px-2 py-0.5 rounded-full bg-[#8C9BFF]/10 hover:bg-[#8C9BFF]/22 border border-[#8C9BFF]/20 text-[10px] font-medium text-[#B8C2FF] transition cursor-pointer"
                  >
                    {t.sourceRef} {leaf.page_number}
                  </button>
                </div>
                {leaf.summary && (
                  <p className="text-[11.5px] text-[#7E8594] mt-1.5 ps-5 leading-relaxed" dir="auto">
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
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent">
      {/* Top Controls */}
      <div className="p-4 border-b border-white/[0.06] bg-[#13151A]/40 space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-violet-500/12 border border-violet-400/20 flex items-center justify-center shrink-0">
              <Network className="w-4 h-4 text-violet-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold text-[#ECEEF2] truncate">
                {t.mindMapTitle}
              </h3>
              <p className="text-[11px] text-[#7E8594] truncate">{t.mindMapDesc}</p>
            </div>
          </div>

          {mindMapTree && (
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={handleExpandAll}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                <span>{t.mindMapExpandAll}</span>
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <Minimize2 className="w-3 h-3" />
                <span>{t.mindMapCollapseAll}</span>
              </button>
              <div className="inline-flex items-center bg-[#0E1015]/80 border border-white/[0.07] rounded-full px-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(75, z - 10))}
                  className="p-1 text-[#7E8594] hover:text-[#ECEEF2] cursor-pointer"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="w-3 h-3" />
                </button>
                <span className="text-[10px] font-mono text-[#B8BEC9] px-1">{zoom}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(125, z + 10))}
                  className="p-1 text-[#7E8594] hover:text-[#ECEEF2] cursor-pointer"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="w-3 h-3" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleExportSvg}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
                title={
                  lang === 'ar'
                    ? 'تحميل الرسم بصيغة SVG'
                    : lang === 'fr'
                      ? 'Télécharger en SVG'
                      : 'Download visual SVG diagram'
                }
              >
                <ImageIcon className="w-3 h-3 text-violet-300" />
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
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <Download className="w-3 h-3 text-cyan-300" />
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
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[10.5px] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-sky-300" />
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
            className="flex-1 px-3.5 py-2 rounded-xl bg-[#0E1015]/85 border border-white/[0.08] text-xs text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none focus:border-violet-400/50 transition"
          />
          <button
            type="submit"
            disabled={isGeneratingMindMap}
            className="px-4 py-2 rounded-full bg-[#ECEEF2] hover:bg-white disabled:opacity-45 text-[#0B0C0F] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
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

      {/* Canvas */}
      <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-5 bg-dot-grid">
        {!mindMapTree ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/12 border border-violet-400/20 flex items-center justify-center mb-3.5">
              <Network className="w-6 h-6 text-violet-300" />
            </div>
            <h4 className="text-[14px] font-semibold text-[#ECEEF2] mb-1.5">
              {t.mindMapTitle}
            </h4>
            <p className="text-xs text-[#7E8594] max-w-md mb-5 leading-relaxed">
              {t.mindMapDesc}
            </p>
            <button
              type="button"
              disabled={isGeneratingMindMap}
              onClick={onGenerateMindMap}
              className="px-4 py-2 rounded-full bg-[#ECEEF2] hover:bg-white disabled:opacity-45 text-[#0B0C0F] text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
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
            style={
              zoom === 100
                ? undefined
                : {
                    transform: `scale(${zoom / 100})`,
                    transformOrigin: lang === 'ar' ? 'top right' : 'top left',
                    width: `${10000 / zoom}%`,
                  }
            }
            className="max-w-[78ch] mx-auto space-y-4 pb-6 transition-transform duration-150"
          >
            {/* Central Root Node */}
            <div
              onClick={() =>
                setActiveNode({
                  title: mindMapTree.title,
                  summary: mindMapTree.summary,
                })
              }
              className="p-4 sm:p-5 rounded-2xl bg-[#1A1D24] border border-violet-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] cursor-pointer hover:border-violet-300/45 transition"
            >
              <div className="flex items-center gap-2.5 mb-1.5">
                <div className="w-7 h-7 rounded-xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                </div>
                <h3 className="text-[15px] font-semibold text-[#ECEEF2]" dir="auto">
                  {mindMapTree.title}
                </h3>
              </div>
              {mindMapTree.summary && (
                <p className="text-[12.5px] text-[#B8BEC9] leading-relaxed" dir="auto">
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

      {/* Selected Node Inspector */}
      {activeNode && (
        <div className="p-3.5 px-4 border-t border-white/[0.08] bg-[#171A21] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[#ECEEF2] truncate" dir="auto">
                {activeNode.title}
              </span>
              {activeNode.pageNumber && (
                <button
                  type="button"
                  onClick={() =>
                    handleJumpNode(activeNode.documentTitle, activeNode.pageNumber!)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#8C9BFF]/12 hover:bg-[#8C9BFF]/22 border border-[#8C9BFF]/25 text-[10.5px] font-medium text-[#B8C2FF] transition cursor-pointer shrink-0"
                >
                  <BookOpen className="w-3 h-3" />
                  <span>
                    {t.sourceRef} {activeNode.pageNumber}
                  </span>
                </button>
              )}
            </div>
            {activeNode.summary && (
              <p className="text-[11.5px] text-[#969CA8] mt-1 line-clamp-2 leading-relaxed" dir="auto">
                {activeNode.summary}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveNode(null)}
            className="text-xs text-[#7E8594] hover:text-[#ECEEF2] px-2 py-1 rounded-lg hover:bg-white/[0.06] transition cursor-pointer"
            aria-label="Close inspector"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
