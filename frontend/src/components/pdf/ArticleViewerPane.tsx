import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  Loader2,
} from 'lucide-react';
import type { ArticlePageItem } from '../../types';
import { apiFetch } from '../../services/api';

interface ArticleViewerPaneProps {
  documentId: string;
  documentTitle: string;
  sourceUrl?: string | null;
  totalPages: number;
  pdfPage: number;
  dir: 'ltr' | 'rtl';
  pageLabel: string;
  openSourceLabel: string;
  onJumpToPage: (page: number) => void;
}

export function ArticleViewerPane({
  documentId,
  documentTitle,
  sourceUrl,
  totalPages,
  pdfPage,
  dir,
  pageLabel,
  openSourceLabel,
  onJumpToPage,
}: ArticleViewerPaneProps) {
  const [pages, setPages] = useState<ArticlePageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageInput, setPageInput] = useState(String(pdfPage));

  useEffect(() => {
    setPageInput(String(pdfPage));
  }, [pdfPage]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch(`/api/documents/${documentId}/content`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        setPages(data?.pages || []);
      })
      .catch(() => {
        if (active) setPages([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [documentId]);

  const currentPageObj =
    pages.find((p) => p.page_number === pdfPage) || pages[pdfPage - 1] || null;

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(pageInput, 10);
    if (!Number.isNaN(num)) {
      onJumpToPage(num);
    } else {
      setPageInput(String(pdfPage));
    }
  };

  return (
    <section className="w-1/2 min-h-0 rounded-2xl border border-white/[0.08] bg-[#0B0D15]/80 backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl">
      {/* Top Toolbar */}
      <div className="h-14 px-3.5 border-b border-white/[0.07] flex items-center justify-between gap-2 bg-white/[0.02]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0">
            <Globe className="w-3.5 h-3.5 text-cyan-300" />
          </div>
          <span className="text-xs font-semibold text-slate-200 truncate" dir="auto">
            {documentTitle}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Page / Section Navigation */}
          <div className="flex items-center gap-1 bg-black/40 px-2 py-1 rounded-xl border border-white/[0.07]">
            <button
              type="button"
              disabled={pdfPage <= 1}
              onClick={() => onJumpToPage(pdfPage - 1)}
              className="p-1 rounded-md text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
            >
              {dir === 'rtl' ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            </button>
            <form onSubmit={handlePageSubmit} className="flex items-center gap-1 text-xs">
              <span className="text-slate-500">{pageLabel}</span>
              <input
                type="text"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                className="w-9 text-center bg-white/[0.06] border border-white/10 rounded px-1 py-0.5 text-white font-semibold focus:outline-none focus:border-cyan-400"
              />
              <span className="text-slate-500">/ {totalPages}</span>
            </form>
            <button
              type="button"
              disabled={pdfPage >= totalPages}
              onClick={() => onJumpToPage(pdfPage + 1)}
              className="p-1 rounded-md text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
            >
              {dir === 'rtl' ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>

          {sourceUrl && (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300 hover:text-white px-2.5 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 transition"
              title={sourceUrl}
            >
              <ExternalLink className="w-3 h-3" />
              <span className="hidden xl:inline">{openSourceLabel}</span>
            </a>
          )}
        </div>
      </div>

      {/* Article Reader Content */}
      <div className="flex-1 overflow-y-auto p-6 bg-[#080A11]/60">
        {loading ? (
          <div className="h-full flex items-center justify-center text-cyan-300">
            <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
          </div>
        ) : currentPageObj ? (
          <article className="max-w-2xl mx-auto space-y-4" dir="auto">
            {sourceUrl && pdfPage === 1 && (
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] text-xs text-slate-400 truncate" dir="ltr">
                {sourceUrl}
              </div>
            )}
            {currentPageObj.content.split('\n\n').map((block, i) => {
              const trimmed = block.trim();
              if (trimmed.startsWith('## ')) {
                return (
                  <h3
                    key={i}
                    className="text-base font-bold text-cyan-300 pt-2 border-b border-white/[0.06] pb-1.5"
                  >
                    {trimmed.slice(3)}
                  </h3>
                );
              }
              return (
                <p
                  key={i}
                  className="text-sm text-slate-200 leading-7 whitespace-pre-line"
                >
                  {trimmed}
                </p>
              );
            })}
          </article>
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-slate-500">
            No content available for this section.
          </div>
        )}
      </div>
    </section>
  );
}