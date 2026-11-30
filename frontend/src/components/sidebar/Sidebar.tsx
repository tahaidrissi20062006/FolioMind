import React from 'react';
import {
  Bot,
  FileText,
  Globe,
  Loader2,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { DocumentItem, JobStatus, LangCode, User } from '../../types';
import type { TranslationSchema } from '../../i18n/translations';

interface SidebarProps {
  t: TranslationSchema;
  lang: LangCode;
  setLang: (code: LangCode) => void;
  user: User;
  onLogout: () => void;
  documents: DocumentItem[];
  selectedDoc: DocumentItem | null;
  standaloneGeneralMode: boolean;
  isUploading: boolean;
  backgroundJob: JobStatus | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onCancelUploadOrIndexing: () => void;
  onOpenStandaloneGeneralAI: () => void;
  onSelectDocument: (docId: string) => void;
  onDeleteDocument: (docId: string, e: React.MouseEvent) => void;
}

export function Sidebar({
  t,
  lang,
  setLang,
  user,
  onLogout,
  documents,
  selectedDoc,
  standaloneGeneralMode,
  isUploading,
  backgroundJob,
  fileInputRef,
  onFileInputChange,
  onCancelUploadOrIndexing,
  onOpenStandaloneGeneralAI,
  onSelectDocument,
  onDeleteDocument,
}: SidebarProps) {
  const initials = user.full_name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <aside className="relative z-10 w-76 bg-[#0B0D15]/85 backdrop-blur-2xl border-e border-white/[0.07] flex flex-col shrink-0">
      <div className="p-5 border-b border-white/[0.06]">
        <div className="flex items-center gap-3 mb-4">
          <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-cyan-400 p-[1px] shadow-lg shadow-violet-500/25">
            <div className="w-full h-full rounded-2xl bg-[#0D101B] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-cyan-300" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
                FolioMind
              </h1>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-violet-500/15 text-violet-300 border border-violet-500/25">
                AI
              </span>
            </div>
            <p className="text-[11px] text-slate-400">{t.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center justify-between bg-white/[0.03] p-1 rounded-xl border border-white/[0.07]">
          <div className="flex items-center gap-1.5 px-2 text-slate-400">
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="flex gap-1">
            {(['en', 'fr', 'ar'] as LangCode[]).map((code) => (
              <button
                key={code}
                onClick={() => setLang(code)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold uppercase transition-all cursor-pointer ${
                  lang === code
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/30'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {code === 'ar' ? 'عربي' : code}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-4 space-y-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          onChange={onFileInputChange}
          className="hidden"
        />
        {isUploading ? (
          <div className="flex gap-2">
            <div className="flex-1 py-2.5 px-3 rounded-xl bg-violet-600/20 border border-violet-500/30 text-cyan-300 font-medium text-xs flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span className="truncate">{t.uploadingBtn}</span>
            </div>
            <button
              onClick={onCancelUploadOrIndexing}
              className="px-3 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
              title={t.stopBtn}
            >
              <X className="w-4 h-4" />
              <span>{t.stopBtn}</span>
            </button>
          </div>
        ) : (
          <button
            onClick={() => fileInputRef.current?.click()}
            className="group relative w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 hover:from-violet-500 hover:via-indigo-500 hover:to-cyan-500 text-white font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-violet-600/25 cursor-pointer"
          >
            <Plus className="w-4 h-4 transition-transform group-hover:rotate-90" />
            <span>{t.uploadBtn}</span>
          </button>
        )}

        <button
          onClick={onOpenStandaloneGeneralAI}
          className={`w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
            standaloneGeneralMode
              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
              : 'bg-white/[0.03] hover:bg-emerald-500/10 border-white/[0.08] hover:border-emerald-500/35 text-slate-300 hover:text-emerald-200'
          }`}
        >
          <Bot className="w-3.5 h-3.5 text-emerald-400" />
          <span>{t.scopeGeneral}</span>
        </button>

        {backgroundJob && backgroundJob.status === 'indexing' && (
          <div className="mt-2 p-2.5 rounded-xl bg-white/[0.03] border border-cyan-500/25">
            <div className="flex items-center justify-between text-[11px] mb-1.5 gap-2">
              <span className="text-cyan-300 font-medium truncate">{backgroundJob.step}</span>
              <button
                onClick={onCancelUploadOrIndexing}
                className="shrink-0 px-1.5 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 text-[10px] font-semibold flex items-center gap-0.5 transition cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>{t.stopBtn}</span>
              </button>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${backgroundJob.percent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5">
        <div className="px-2.5 py-1 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {t.libraryTitle}
          </span>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/[0.04] text-slate-400">
            {documents.length}
          </span>
        </div>

        {documents.length === 0 ? (
          <div className="mx-2 mt-4 p-4 rounded-xl border border-dashed border-white/[0.08] text-center">
            <p className="text-xs text-slate-500">{t.emptyLibrary}</p>
          </div>
        ) : (
          documents.map((doc) => {
            const isSelected = selectedDoc?.id === doc.id;
            return (
              <div
                key={doc.id}
                onClick={() => onSelectDocument(doc.id)}
                className={`group relative flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-gradient-to-r from-violet-600/15 to-cyan-500/10 border border-violet-500/35 text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]'
                    : 'hover:bg-white/[0.04] text-slate-300 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-violet-500/20 text-cyan-300'
                        : 'bg-white/[0.04] text-slate-400'
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <p className="text-sm font-medium truncate" dir="auto">
                      {doc.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {doc.total_pages} {t.pages}
                    </p>
                  </div>
                </div>
                <button
                  onClick={(e) => onDeleteDocument(doc.id, e)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer"
                  title="Delete document"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Authenticated User Profile Footer */}
      <div className="p-3 border-t border-white/[0.07] bg-black/25">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-cyan-500 flex items-center justify-center text-xs font-bold text-white shrink-0">
              {initials || 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate" dir="auto">
                {user.full_name}
              </p>
              <p className="text-[10px] text-slate-400 truncate" dir="ltr">
                {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title={t.auth.logoutBtn}
            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}