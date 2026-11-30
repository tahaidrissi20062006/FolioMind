import React, { useState } from 'react';
import {
  Bot,
  FileText,
  Folder,
  FolderPlus,
  Globe,
  Link2,
  Loader2,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { DocumentItem, FolderItem, JobStatus, LangCode, User } from '../../types';
import type { TranslationSchema } from '../../i18n/translations';

const FOLDER_COLORS: { key: string; dot: string; activeBg: string }[] = [
  { key: 'violet', dot: 'bg-violet-400', activeBg: 'bg-violet-500/20 border-violet-400/50 text-violet-200' },
  { key: 'cyan', dot: 'bg-cyan-400', activeBg: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200' },
  { key: 'emerald', dot: 'bg-emerald-400', activeBg: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' },
  { key: 'amber', dot: 'bg-amber-400', activeBg: 'bg-amber-500/20 border-amber-400/50 text-amber-200' },
  { key: 'rose', dot: 'bg-rose-400', activeBg: 'bg-rose-500/20 border-rose-400/50 text-rose-200' },
];

interface SidebarProps {
  t: TranslationSchema;
  lang: LangCode;
  setLang: (code: LangCode) => void;
  user: User;
  onLogout: () => void;
  documents: DocumentItem[];
  folders: FolderItem[];
  selectedFolderId: string;
  setSelectedFolderId: (id: string) => void;
  onCreateFolder: (name: string, color: string) => Promise<boolean>;
  onDeleteFolder: (folderId: string) => Promise<void>;
  onAssignDocumentFolder: (docId: string, folderId: string | null) => Promise<void>;
  selectedDoc: DocumentItem | null;
  standaloneGeneralMode: boolean;
  isUploading: boolean;
  isIngestingUrl: boolean;
  backgroundJob: JobStatus | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onIngestUrl: (url: string) => Promise<boolean>;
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
  folders,
  selectedFolderId,
  setSelectedFolderId,
  onCreateFolder,
  onDeleteFolder,
  onAssignDocumentFolder,
  selectedDoc,
  standaloneGeneralMode,
  isUploading,
  isIngestingUrl,
  backgroundJob,
  fileInputRef,
  onFileInputChange,
  onIngestUrl,
  onCancelUploadOrIndexing,
  onOpenStandaloneGeneralAI,
  onSelectDocument,
  onDeleteDocument,
}: SidebarProps) {
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlValue, setUrlValue] = useState('');

  const [showFolderForm, setShowFolderForm] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [folderColor, setFolderColor] = useState('violet');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);

  const initials = user.full_name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlValue.trim() || isIngestingUrl) return;
    const ok = await onIngestUrl(urlValue.trim());
    if (ok) {
      setUrlValue('');
      setShowUrlInput(false);
    }
  };

  const handleFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim() || isCreatingFolder) return;
    setIsCreatingFolder(true);
    const ok = await onCreateFolder(folderName.trim(), folderColor);
    setIsCreatingFolder(false);
    if (ok) {
      setFolderName('');
      setShowFolderForm(false);
    }
  };

  const filteredDocuments =
    selectedFolderId === 'all'
      ? documents
      : documents.filter((d) => d.folder_id === selectedFolderId);

  const getColorStyle = (colorKey: string) =>
    FOLDER_COLORS.find((c) => c.key === colorKey) || FOLDER_COLORS[0];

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
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="group relative py-2.5 px-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 hover:from-violet-500 hover:via-indigo-500 hover:to-cyan-500 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-violet-600/25 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 transition-transform group-hover:rotate-90 shrink-0" />
              <span className="truncate">{t.uploadBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowUrlInput((prev) => !prev)}
              className={`py-2.5 px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                showUrlInput
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                  : 'bg-white/[0.04] hover:bg-cyan-500/10 border-white/[0.1] hover:border-cyan-500/40 text-slate-200'
              }`}
            >
              <Link2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">{t.addUrlBtn}</span>
            </button>
          </div>
        )}

        {showUrlInput && !isUploading && (
          <form
            onSubmit={handleUrlSubmit}
            className="p-2.5 rounded-xl bg-black/40 border border-cyan-500/30 space-y-2"
          >
            <input
              type="url"
              required
              dir="ltr"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              placeholder={t.urlPlaceholder}
              disabled={isIngestingUrl}
              className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                disabled={isIngestingUrl || !urlValue.trim()}
                className="flex-1 py-1.5 px-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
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
              <button
                type="button"
                onClick={() => setShowUrlInput(false)}
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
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

      {/* Folders Filter & Creator */}
      <div className="px-3 pb-2 space-y-2">
        <div className="px-2.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {t.libraryTitle}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowFolderForm((p) => !p)}
              title={t.newFolderTooltip}
              className="p-1 rounded-md bg-white/[0.04] hover:bg-violet-500/20 text-slate-400 hover:text-violet-300 transition cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/[0.04] text-slate-400">
              {filteredDocuments.length}
            </span>
          </div>
        </div>

        {showFolderForm && (
          <form
            onSubmit={handleFolderSubmit}
            className="mx-1 p-2.5 rounded-xl bg-black/45 border border-violet-500/30 space-y-2"
          >
            <input
              type="text"
              required
              dir="auto"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder={t.folderNamePlaceholder}
              className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {FOLDER_COLORS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setFolderColor(c.key)}
                    className={`w-4 h-4 rounded-full ${c.dot} transition cursor-pointer ${
                      folderColor === c.key ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="submit"
                  disabled={isCreatingFolder || !folderName.trim()}
                  className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
                >
                  {t.createFolderBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setShowFolderForm(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Folder Chips */}
        <div className="px-1 flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setSelectedFolderId('all')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              selectedFolderId === 'all'
                ? 'bg-violet-500/20 border-violet-400/50 text-white'
                : 'bg-white/[0.03] border-white/[0.07] text-slate-400 hover:text-white'
            }`}
          >
            {t.allFoldersLabel} ({documents.length})
          </button>

          {folders.map((folder) => {
            const cStyle = getColorStyle(folder.color);
            const active = selectedFolderId === folder.id;
            return (
              <div
                key={folder.id}
                onClick={() => setSelectedFolderId(folder.id)}
                className={`group/f inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                  active
                    ? cStyle.activeBg
                    : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${cStyle.dot} shrink-0`} />
                <span className="truncate max-w-[95px]" dir="auto">
                  {folder.name}
                </span>
                <span className="text-[10px] opacity-70">{folder.document_count}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(t.deleteFolderConfirm)) {
                      onDeleteFolder(folder.id);
                    }
                  }}
                  className="opacity-0 group-hover/f:opacity-100 text-slate-400 hover:text-rose-400 transition cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Documents List */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5">
        {filteredDocuments.length === 0 ? (
          <div className="mx-2 mt-4 p-4 rounded-xl border border-dashed border-white/[0.08] text-center">
            <p className="text-xs text-slate-500">{t.emptyLibrary}</p>
          </div>
        ) : (
          filteredDocuments.map((doc) => {
            const isSelected = selectedDoc?.id === doc.id;
            const isUrl = doc.source_type === 'url';
            const docFolder = folders.find((f) => f.id === doc.folder_id);
            const docFolderStyle = docFolder ? getColorStyle(docFolder.color) : null;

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
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-violet-500/20 text-cyan-300'
                        : 'bg-white/[0.04] text-slate-400'
                    }`}
                  >
                    {isUrl ? (
                      <Globe className="w-4 h-4 text-cyan-400" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate" dir="auto">
                      {doc.title}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                      <span>
                        {doc.total_pages} {t.pages}
                      </span>
                      {docFolder && docFolderStyle && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-white/[0.05] text-slate-300 text-[10px] truncate max-w-[90px]">
                          <span className={`w-1.5 h-1.5 rounded-full ${docFolderStyle.dot}`} />
                          <span className="truncate">{docFolder.name}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {folders.length > 0 && (
                    <div className="relative opacity-0 group-hover:opacity-100 transition">
                      <select
                        value={doc.folder_id || ''}
                        onChange={(e) =>
                          onAssignDocumentFolder(doc.id, e.target.value || null)
                        }
                        title={docFolder?.name || t.noFolderOption}
                        className="w-6 h-6 opacity-0 absolute inset-0 cursor-pointer"
                      >
                        <option value="" className="bg-[#0B0D15] text-slate-200">
                          {t.noFolderOption}
                        </option>
                        {folders.map((f) => (
                          <option
                            key={f.id}
                            value={f.id}
                            className="bg-[#0B0D15] text-slate-200"
                          >
                            {f.name}
                          </option>
                        ))}
                      </select>
                      <div className="p-1.5 rounded-lg hover:bg-violet-500/20 text-slate-400 hover:text-violet-300 pointer-events-none">
                        <Folder className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  )}

                  <button
                    onClick={(e) => onDeleteDocument(doc.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer"
                    title="Delete document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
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