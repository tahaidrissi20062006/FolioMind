import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react';
import { apiFetch } from '../../services/api';

export interface PdfViewerLabels {
  loadError?: string;
  openNewTab?: string;
  loading?: string;
  unavailable?: string;
  showNativeToolbar?: string;
  hideNativeToolbar?: string;
  previousPage?: string;
  nextPage?: string;
}

interface PdfViewerPaneProps {
  documentId: string;
  documentTitle: string;
  totalPages: number;
  pdfPage: number;
  dir: 'ltr' | 'rtl';
  pageLabel: string;
  onJumpToPage: (page: number) => void;
  labels?: PdfViewerLabels;
}

export function PdfViewerPane({
  documentId,
  documentTitle,
  totalPages,
  pdfPage,
  dir,
  pageLabel,
  onJumpToPage,
  labels,
}: PdfViewerPaneProps) {
  const safeTotalPages = Math.max(1, totalPages || 1);
  const safePage = Math.max(1, Math.min(safeTotalPages, pdfPage || 1));

  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageInput, setPageInput] = useState<string>(String(safePage));
  const [showNativeToolbar, setShowNativeToolbar] = useState<boolean>(false);

  const skipBlurCommitRef = useRef(false);
  const loadErrorMessageRef = useRef(
    labels?.loadError ?? 'Unable to load protected PDF document.'
  );

  useEffect(() => {
    loadErrorMessageRef.current =
      labels?.loadError ?? 'Unable to load protected PDF document.';
  }, [labels?.loadError]);

  useEffect(() => {
    setPageInput(String(safePage));
  }, [safePage]);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    setIsLoadingPdf(true);
    setLoadError(null);
    setPdfBlobUrl(null);

    (async () => {
      try {
        const res = await apiFetch(
          `/api/documents/${encodeURIComponent(documentId)}/file`
        );
        if (!res.ok) {
          throw new Error(loadErrorMessageRef.current);
        }
        const blob = await res.blob();
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPdfBlobUrl(objectUrl);
      } catch (err: unknown) {
        if (active) {
          setLoadError(
            err instanceof Error && err.message
              ? err.message
              : loadErrorMessageRef.current
          );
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
  }, [documentId]);

  const commitPageInput = () => {
    if (skipBlurCommitRef.current) {
      skipBlurCommitRef.current = false;
      return;
    }
    const trimmed = pageInput.trim();
    if (/^\d+$/.test(trimmed)) {
      const parsed = parseInt(trimmed, 10);
      const clamped = Math.max(1, Math.min(safeTotalPages, parsed));
      setPageInput(String(clamped));
      if (clamped !== safePage) {
        onJumpToPage(clamped);
      }
    } else {
      setPageInput(String(safePage));
    }
  };

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    commitPageInput();
  };

  const handlePageKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      skipBlurCommitRef.current = true;
      setPageInput(String(safePage));
      e.currentTarget.blur();
    }
  };

  const pdfHash = showNativeToolbar
    ? `page=${safePage}&navpanes=0`
    : `page=${safePage}&toolbar=0&navpanes=0`;

  const openNewTabLabel = labels?.openNewTab ?? 'Open in new tab';
  const loadingLabel = labels?.loading ?? 'Loading PDF...';
  const unavailableLabel = labels?.unavailable ?? 'PDF unavailable.';
  const toolbarToggleLabel = showNativeToolbar
    ? (labels?.hideNativeToolbar ?? 'Hide browser PDF toolbar')
    : (labels?.showNativeToolbar ?? 'Show zoom, find & print controls');

  return (
    <section className="w-full flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent">
      <div className="h-12 px-3.5 border-b border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-sky-500/12 border border-sky-400/20 flex items-center justify-center shrink-0">
            <BookOpen className="w-3.5 h-3.5 text-sky-300" />
          </div>
          <span
            className="text-[13px] font-semibold text-[#ECEEF2] truncate"
            dir="auto"
          >
            {documentTitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5 bg-[#171A21] px-1 py-0.5 rounded-full border border-white/[0.08]">
            <button
              type="button"
              onClick={() => onJumpToPage(Math.max(1, safePage - 1))}
              disabled={safePage <= 1}
              className="p-1 rounded-full hover:bg-white/[0.06] disabled:opacity-30 text-[#8A91A0] hover:text-[#ECEEF2] transition cursor-pointer"
              aria-label={labels?.previousPage ?? 'Previous page'}
            >
              {dir === 'rtl' ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5" />
              )}
            </button>

            <form
              onSubmit={handlePageSubmit}
              className="flex items-center gap-1 text-[11px] px-1"
            >
              <span className="text-[#7E8594] hidden sm:inline">{pageLabel}</span>
              <input
                type="text"
                inputMode="numeric"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onKeyDown={handlePageKeyDown}
                onBlur={commitPageInput}
                className="w-11 py-0.5 rounded-md bg-[#0E1015] border border-white/[0.08] text-center text-[11px] font-medium text-[#ECEEF2] focus:outline-none focus:border-[#8C9BFF]/60"
                aria-label={pageLabel}
              />
              <span className="text-[#666D7A]">/ {safeTotalPages}</span>
            </form>

            <button
              type="button"
              onClick={() => onJumpToPage(Math.min(safeTotalPages, safePage + 1))}
              disabled={safePage >= safeTotalPages}
              className="p-1 rounded-full hover:bg-white/[0.06] disabled:opacity-30 text-[#8A91A0] hover:text-[#ECEEF2] transition cursor-pointer"
              aria-label={labels?.nextPage ?? 'Next page'}
            >
              {dir === 'rtl' ? (
                <ChevronLeft className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {pdfBlobUrl && (
            <>
              <button
                type="button"
                onClick={() => setShowNativeToolbar((prev) => !prev)}
                className={`inline-flex items-center justify-center w-7 h-7 rounded-full border transition cursor-pointer ${
                  showNativeToolbar
                    ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                    : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-[#8A91A0] hover:text-[#ECEEF2]'
                }`}
                title={toolbarToggleLabel}
                aria-label={toolbarToggleLabel}
                aria-pressed={showNativeToolbar}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>

              <a
                href={`${pdfBlobUrl}#page=${safePage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[#8A91A0] hover:text-[#ECEEF2] transition"
                title={openNewTabLabel}
                aria-label={openNewTabLabel}
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 bg-[#0E1015] flex items-center justify-center">
        {isLoadingPdf ? (
          <div className="flex flex-col items-center gap-2.5 text-xs text-[#969CA8]">
            <Loader2 className="w-5 h-5 animate-spin text-[#8C9BFF]" />
            <span>{loadingLabel}</span>
          </div>
        ) : loadError || !pdfBlobUrl ? (
          <p className="text-xs text-rose-300 px-4 text-center">
            {loadError || unavailableLabel}
          </p>
        ) : (
          <iframe
            key={`${documentId}-${safePage}-${showNativeToolbar ? 'native' : 'clean'}`}
            src={`${pdfBlobUrl}#${pdfHash}`}
            className="w-full h-full border-0"
            title={documentTitle}
          />
        )}
      </div>
    </section>
  );
}