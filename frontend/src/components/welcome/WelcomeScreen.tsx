import React, { useState } from 'react';
import { Bot, Loader2, Sparkles, UploadCloud, X } from 'lucide-react';
import type { TranslationSchema } from '../../i18n/translations';

interface WelcomeScreenProps {
  t: TranslationSchema;
  isUploading: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onUploadFile: (file: File) => void;
  onCancelUpload: () => void;
  onOpenStandaloneGeneralAI: () => void;
}

export function WelcomeScreen({
  t,
  isUploading,
  fileInputRef,
  onUploadFile,
  onCancelUpload,
  onOpenStandaloneGeneralAI,
}: WelcomeScreenProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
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
          className={`group relative mx-auto max-w-lg p-10 rounded-3xl border-2 border-dashed transition-all cursor-pointer backdrop-blur-xl ${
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