import React, { useState } from 'react';
import { Bot, Link2, Loader2, Sparkles, UploadCloud, X } from 'lucide-react';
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
    <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-8 bg-dot-grid overflow-y-auto">
      <div className="max-w-2xl w-full text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/25 text-violet-300 text-[11px] font-bold tracking-wider mb-6">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>{t.badge}</span>
        </div>

        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-4 leading-tight">
          {t.welcomeTitle}{' '}
          <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
            {t.welcomeHighlight}
          </span>
        </h2>

        <p className="text-slate-400 text-sm sm:text-base max-w-xl mx-auto mb-8 leading-relaxed">
          {t.welcomeDesc}
        </p>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => !isUploading && fileInputRef.current?.click()}
          className={`group relative mx-auto max-w-lg p-9 rounded-3xl border-2 border-dashed transition-all cursor-pointer backdrop-blur-xl ${
            isDragging
              ? 'border-cyan-400 bg-cyan-500/10 scale-[1.02]'
              : 'border-white/[0.12] hover:border-violet-500/60 bg-white/[0.02] hover:bg-white/[0.04]'
          }`}
        >
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-violet-600/20 to-cyan-500/20 border border-white/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-xl">
            {isUploading ? (
              <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
            ) : (
              <UploadCloud className="w-8 h-8 text-violet-300 group-hover:text-cyan-300 transition" />
            )}
          </div>

          <p className="text-base font-semibold text-white mb-1.5">
            {isUploading ? t.uploadingBtn : t.dropzoneTitle}
          </p>
          <p className="text-xs text-slate-400">{t.dropzoneSub}</p>

          {isUploading && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCancelUpload();
              }}
              className="mt-5 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-300 text-xs font-semibold transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t.stopBtn}</span>
            </button>
          )}
        </div>

        {/* Web URL / Article Ingestion Bar */}
        <form
          onSubmit={handleUrlSubmit}
          className="mx-auto max-w-lg mt-4 flex items-center gap-2 p-2 rounded-2xl bg-[#0B0D15]/90 border border-white/[0.1] focus-within:border-cyan-500/50 backdrop-blur-xl"
        >
          <div className="ps-2.5 text-cyan-400 shrink-0">
            <Link2 className="w-4 h-4" />
          </div>
          <input
            type="url"
            required
            dir="ltr"
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            placeholder={t.urlPlaceholder}
            disabled={isIngestingUrl || isUploading}
            className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isIngestingUrl || isUploading || !urlValue.trim()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition shrink-0 cursor-pointer"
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

        <div className="mt-5">
          <button
            type="button"
            onClick={onOpenStandaloneGeneralAI}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 hover:text-white text-xs font-semibold transition cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            <span>{t.openGeneralChatBtn}</span>
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {t.features.map((feat, fIdx) => (
            <span
              key={fIdx}
              className="px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.07] text-xs text-slate-300"
            >
              {feat}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}