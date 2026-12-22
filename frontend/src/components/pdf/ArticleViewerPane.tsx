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

  const emptyMessage =
    dir === 'rtl'
      ? 'لا يوجد محتوى متاح لهذا القسم.'
      : 'No content available for this section.';

  return (
    <section className="w-full flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent">
      {/* Slim Header Matching App.tsx */}
      <div className="h-12 px-4 border-b border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-cyan-500/12 border border-cyan-400/20 flex items-center justify-center shrink-0">
            <Globe className="w-3.5 h-3.5 text-cyan-300" />
          </div>
          <span className="text-[13px] font-semibold text-[#ECEEF2] truncate" dir="auto">
            {documentTitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Page / Section Navigation Pill */}
          <div className="flex items-center gap-0.5 bg-[#171A21] px-1.5 py-0.5 rounded-full border border-white/[0.08]">
            <button
              type="button"
              disabled={pdfPage <= 1}
              onClick={() => onJumpToPage(pdfPage - 1)}
              className="p-1 rounded-full text-[#8A91A0] hover:text-[#ECEEF2] hover:bg-white/[0.06] disabled:opacity-30 transition cursor-pointer"
              aria-label="Previous section"
            >
              {dir === 'rtl' ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5" />
              )}
            </button>

            <form onSubmit={handlePageSubmit} className="flex items-center gap-1 text-[11px] px-1">
              <span className="text-[#7E8594] hidden sm:inline">{pageLabel}</span>
              <input
                type="text"
                inputMode="numeric"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => {
                  const num = parseInt(pageInput, 10);
                  if (!Number.isNaN(num) && num !== pdfPage) {
                    onJumpToPage(num);
                  } else {
                    setPageInput(String(pdfPage));
                  }
                }}
                className="w-9 text-center bg-[#0E1015] border border-white/[0.08] rounded-md px-1 py-0.5 text-[#ECEEF2] font-medium focus:outline-none focus:border-[#8C9BFF]/60"
              />
              <span className="text-[#666D7A]">/ {totalPages}</span>
            </form>

            <button
              type="button"
              disabled={pdfPage >= totalPages}
              onClick={() => onJumpToPage(pdfPage + 1)}
              className="p-1 rounded-full text-[#8A91A0] hover:text-[#ECEEF2] hover:bg-white/[0.06] disabled:opacity-30 transition cursor-pointer"
              aria-label="Next section"
            >
              {dir === 'rtl' ? (
                <ChevronLeft className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {sourceUrl && (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#D7DBE3] hover:text-white px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] transition"
              title={sourceUrl}
            >
              <ExternalLink className="w-3 h-3 text-cyan-300" />
              <span className="hidden xl:inline">{openSourceLabel}</span>
            </a>
          )}
        </div>
      </div>

      {/* Editorial Article Reader Surface */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-7 bg-[#0E1015]/55">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#8C9BFF]" />
          </div>
        ) : currentPageObj ? (
          <article className="max-w-[68ch] mx-auto space-y-5 pb-10" dir="auto">
            {sourceUrl && pdfPage === 1 && (
              <div
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-[#171A21] border border-white/[0.06] text-[11.5px] text-[#969CA8] truncate"
                dir="ltr"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <span className="truncate">{sourceUrl}</span>
              </div>
            )}
            {currentPageObj.content.split('\n\n').map((block, i) => {
              const trimmed = block.trim();
              if (!trimmed) return null;
              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={i} className="text-[15px] font-semibold text-[#9DD9F8] pt-2">
                    {trimmed.slice(4)}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3
                    key={i}
                    className="text-[17px] font-semibold tracking-tight text-[#ECEEF2] pt-3 pb-2 border-b border-white/[0.06]"
                  >
                    {trimmed.slice(3)}
                  </h3>
                );
              }
              if (trimmed.startsWith('> ')) {
                return (
                  <blockquote
                    key={i}
                    className="border-s-2 border-[#8C9BFF]/50 ps-4 py-2 text-[14px] text-[#B8BEC9] bg-[#171A21]/80 rounded-e-xl leading-[1.8]"
                  >
                    {trimmed.slice(2)}
                  </blockquote>
                );
              }
              return (
                <p
                  key={i}
                  className="text-[14.5px] text-[#DCE0E8] leading-[1.85] whitespace-pre-line"
                >
                  {trimmed}
                </p>
              );
            })}
          </article>
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-[#6E7585]">
            {emptyMessage}
          </div>
        )}
      </div>
    </section>
  );
}
