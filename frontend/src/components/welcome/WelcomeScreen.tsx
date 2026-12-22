import React, { useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  FileText,
  Link2,
  Loader2,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import type { TranslationSchema } from '../../i18n/translations';

interface WelcomeScreenProps {
  t: TranslationSchema;
  isUploading: boolean;
  isIngestingUrl: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onUploadFile: (file: File) => void;
  onIngestUrl: (url: string) => Promise<boolean>;
  onCancelUpload: () => void;
  onOpenStandaloneGeneralAI: () => void;
}

export function WelcomeScreen({
  t,
  isUploading,
  isIngestingUrl,
  fileInputRef,
  onUploadFile,
  onIngestUrl,
  onCancelUpload,
  onOpenStandaloneGeneralAI,
}: WelcomeScreenProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [urlValue, setUrlValue] = useState('');

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlValue.trim() || isIngestingUrl) return;
    const ok = await onIngestUrl(urlValue.trim());
    if (ok) setUrlValue('');
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className="relative flex-1 flex flex-col items-center justify-center p-6 sm:p-10 bg-dot-grid overflow-y-auto"
    >
      {/* Subtle Ambient Horizon Glow */}
      <div className="pointer-events-none absolute bottom-0 inset-x-0 h-56 bg-[radial-gradient(ellipse_at_bottom,rgba(140,155,255,0.12),transparent_68%)]" />

      <div className="relative z-10 max-w-2xl w-full flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#B8BEC9] text-[11px] font-medium mb-6">
          <Sparkles className="w-3.5 h-3.5 text-[#9AA8FF]" />
          <span>{t.badge}</span>
        </div>

        <h2 className="text-3xl sm:text-[40px] font-semibold tracking-tight text-[#ECEEF2] mb-3 leading-[1.18]">
          {t.welcomeTitle}{' '}
          <span className="bg-gradient-to-r from-[#ECEEF2] via-[#A9B5FF] to-[#8AD8FF] bg-clip-text text-transparent">
            {t.welcomeHighlight}
          </span>
        </h2>

        <p className="text-[#8A91A0] text-sm sm:text-[15px] max-w-lg mb-8 leading-relaxed">
          {t.welcomeDesc}
        </p>

        {/* Action Cards (Gemini Notebook Style) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl mb-5">
          <div
            onClick={() => !isUploading && fileInputRef.current?.click()}
            className={`group flex flex-col items-start justify-between p-5 rounded-2xl border text-start transition-all cursor-pointer min-h-[126px] ${
              isDragging
                ? 'border-sky-400/60 bg-sky-500/10 scale-[1.01]'
                : 'bg-[#191C23]/90 hover:bg-[#20242D] border-white/[0.07] hover:border-white/[0.15]'
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/[0.08] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              {isUploading ? (
                <Loader2 className="w-4 h-4 text-[#9AA8FF] animate-spin" />
              ) : isDragging ? (
                <UploadCloud className="w-4 h-4 text-sky-300" />
              ) : (
                <FileText className="w-4 h-4 text-[#ECEEF2]" />
              )}
            </div>
            <div className="w-full flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-[#ECEEF2] truncate">
                  {isUploading ? t.uploadingBtn : t.dropzoneTitle}
                </p>
                <p className="text-[11.5px] text-[#7E8594] mt-0.5 line-clamp-1">
                  {t.dropzoneSub}
                </p>
              </div>
              {isUploading ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCancelUpload();
                  }}
                  className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 shrink-0 cursor-pointer"
                  aria-label={t.stopBtn}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <ArrowUpRight className="w-4 h-4 text-[#666D7A] group-hover:text-[#ECEEF2] transition shrink-0" />
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenStandaloneGeneralAI}
            className="group flex flex-col items-start justify-between p-5 rounded-2xl bg-[#191C23]/90 hover:bg-[#20242D] border border-white/[0.07] hover:border-emerald-400/30 text-start transition-all cursor-pointer min-h-[126px]"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 border border-emerald-400/20 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Bot className="w-4 h-4 text-emerald-300" />
            </div>
            <div className="w-full flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-[#ECEEF2] truncate">
                  {t.openGeneralChatBtn}
                </p>
                <p className="text-[11.5px] text-[#7E8594] mt-0.5 line-clamp-1">
                  {t.scopeGeneral}
                </p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#666D7A] group-hover:text-emerald-300 transition shrink-0" />
            </div>
          </button>
        </div>

        {/* Floating Pill Web URL Ingestor */}
        <form
          onSubmit={handleUrlSubmit}
          className="w-full max-w-xl flex items-center gap-2 p-1.5 ps-4 rounded-full bg-[#191C23]/95 border border-white/[0.09] focus-within:border-white/[0.2] shadow-[0_14px_34px_-18px_rgba(0,0,0,0.9)] transition"
        >
          <Link2 className="w-4 h-4 text-sky-300 shrink-0" />
          <input
            type="url"
            required
            dir="ltr"
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            placeholder={t.urlPlaceholder}
            disabled={isIngestingUrl || isUploading}
            className="flex-1 bg-transparent text-xs sm:text-sm text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none py-1.5"
          />
          <button
            type="submit"
            disabled={isIngestingUrl || isUploading || !urlValue.trim()}
            className="px-4 py-2 rounded-full bg-[#ECEEF2] hover:bg-white disabled:opacity-35 text-[#0B0C0F] text-xs font-semibold flex items-center gap-1.5 transition shrink-0 cursor-pointer"
          >
            {isIngestingUrl ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t.ingestingUrlBtn}</span>
              </>
            ) : (
              <span>{t.ingestUrlSubmit}</span>
            )}
          </button>
        </form>

        {/* Feature Pills */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          {t.features.map((feat, fIdx) => (
            <span
              key={fIdx}
              className="px-3 py-1 rounded-full bg-white/[0.025] border border-white/[0.06] text-[11px] text-[#8A91A0]"
            >
              {feat}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}