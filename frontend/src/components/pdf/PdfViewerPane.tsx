import { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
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
          throw new Error('Unable to load protected PDF document.');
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
  }, [documentId]);

  return (
    <section className="w-1/2 min-h-0 rounded-2xl border border-white/[0.08] bg-[#0B0D15]/80 backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl">
      <div className="h-14 px-4 border-b border-white/[0.07] flex items-center justify-between bg-white/[0.02]">
        <div className="flex items-center gap-2.5 truncate">
          <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center shrink-0">
            <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <span className="text-sm font-medium text-slate-200 truncate" dir="auto">
            {documentTitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 bg-black/40 px-2 py-1 rounded-xl border border-white/[0.07]">
          <button
            onClick={() => onJumpToPage(pdfPage - 1)}
            disabled={pdfPage <= 1}
            className="p-1 rounded-lg hover:bg-white/10 disabled:opacity-30 text-slate-300 transition cursor-pointer"
          >
            {dir === 'rtl' ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>
          <span className="text-[11px] text-slate-400 px-1">{pageLabel}</span>
          <input
            type="number"
            min={1}
            max={totalPages}
            value={pdfPage}
            onChange={(e) => onJumpToPage(Number(e.target.value))}
            className="w-12 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] text-center text-xs font-semibold text-cyan-300 focus:outline-none focus:border-violet-500"
          />
          <span className="text-[11px] text-slate-500 px-1">/ {totalPages}</span>
          <button
            onClick={() => onJumpToPage(pdfPage + 1)}
            disabled={pdfPage >= totalPages}
            className="p-1 rounded-lg hover:bg-white/10 disabled:opacity-30 text-slate-300 transition cursor-pointer"
          >
            {dir === 'rtl' ? (
              <ChevronLeft className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      <div className="flex-1 bg-[#08090F] flex items-center justify-center">
        {isLoadingPdf ? (
          <div className="flex items-center gap-2 text-xs text-cyan-300">
            <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
            <span>Loading PDF...</span>
          </div>
        ) : loadError || !pdfBlobUrl ? (
          <p className="text-xs text-rose-300">{loadError || 'PDF unavailable'}</p>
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