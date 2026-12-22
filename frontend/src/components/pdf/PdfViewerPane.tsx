import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { apiFetch } from '../../services/api';

interface PdfViewerPaneProps {
  documentId: string;
  documentTitle: string;
  totalPages: number;
  pdfPage: number;
  dir: 'ltr' | 'rtl';
  pageLabel: string;
  onJumpToPage: (page: number) => void;
}

export function PdfViewerPane({
  documentId,
  documentTitle,
  totalPages,
  pdfPage,
  dir,
  pageLabel,
  onJumpToPage,
}: PdfViewerPaneProps) {
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageInput, setPageInput] = useState<string>(String(pdfPage));

  useEffect(() => {
    setPageInput(String(pdfPage));
  }, [pdfPage]);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    setIsLoadingPdf(true);
    setLoadError(null);
    setPdfBlobUrl(null);

    (async () => {
      try {
        const res = await apiFetch(`/api/documents/${documentId}/file`);
        if (!res.ok) {
          throw new Error(
            dir === 'rtl'
              ? 'تعذّر تحميل ملف PDF المحمي.'
              : 'Unable to load protected PDF document.'
          );
        }
        const blob = await res.blob();
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPdfBlobUrl(objectUrl);
      } catch (err: unknown) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'PDF load error');
        }
      } finally {
        if (active) setIsLoadingPdf(false);
      }
    })();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [documentId, dir]);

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
    <section className="w-full flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent">
      {/* Slim Header Matching App.tsx */}
      <div className="h-12 px-4 border-b border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-sky-500/12 border border-sky-400/20 flex items-center justify-center shrink-0">
            <BookOpen className="w-3.5 h-3.5 text-sky-300" />
          </div>
          <span className="text-[13px] font-semibold text-[#ECEEF2] truncate" dir="auto">
            {documentTitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5 bg-[#171A21] px-1.5 py-0.5 rounded-full border border-white/[0.08]">
            <button
              type="button"
              onClick={() => onJumpToPage(pdfPage - 1)}
              disabled={pdfPage <= 1}
              className="p-1 rounded-full hover:bg-white/[0.06] disabled:opacity-30 text-[#8A91A0] hover:text-[#ECEEF2] transition cursor-pointer"
              aria-label="Previous page"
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
                className="w-10 py-0.5 rounded-md bg-[#0E1015] border border-white/[0.08] text-center text-[11px] font-medium text-[#ECEEF2] focus:outline-none focus:border-[#8C9BFF]/60"
              />
              <span className="text-[#666D7A]">/ {totalPages}</span>
            </form>

            <button
              type="button"
              onClick={() => onJumpToPage(pdfPage + 1)}
              disabled={pdfPage >= totalPages}
              className="p-1 rounded-full hover:bg-white/[0.06] disabled:opacity-30 text-[#8A91A0] hover:text-[#ECEEF2] transition cursor-pointer"
              aria-label="Next page"
            >
              {dir === 'rtl' ? (
                <ChevronLeft className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {pdfBlobUrl && (
            <a
              href={`${pdfBlobUrl}#page=${pdfPage}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[#8A91A0] hover:text-[#ECEEF2] transition"
              title={dir === 'rtl' ? 'فتح في تبويب جديد' : 'Open in new tab'}
              aria-label={dir === 'rtl' ? 'فتح في تبويب جديد' : 'Open in new tab'}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 bg-[#0E1015] flex items-center justify-center">
        {isLoadingPdf ? (
          <div className="flex flex-col items-center gap-2.5 text-xs text-[#969CA8]">
            <Loader2 className="w-5 h-5 animate-spin text-[#8C9BFF]" />
            <span>{dir === 'rtl' ? 'جاري تحميل ملف PDF...' : 'Loading PDF...'}</span>
          </div>
        ) : loadError || !pdfBlobUrl ? (
          <p className="text-xs text-rose-300 px-4 text-center">
            {loadError || (dir === 'rtl' ? 'ملف PDF غير متاح.' : 'PDF unavailable')}
          </p>
        ) : (
          <iframe
            key={`${documentId}-${pdfPage}`}
            src={`${pdfBlobUrl}#page=${pdfPage}`}
            className="w-full h-full border-0"
            title={documentTitle}
          />
        )}
      </div>
    </section>
  );
}
