import React, { useMemo, useState } from 'react';
import {
  FileText,
  Folder,
  FolderPlus,
  Globe,
  Link2,
  Loader2,
  PanelLeftClose,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { DocumentItem, FolderItem, JobStatus } from '../../types';
import type { TranslationSchema } from '../../i18n/translations';

const FOLDER_COLORS: { key: string; dot: string; activeBg: string }[] = [
  { key: 'violet', dot: 'bg-indigo-400', activeBg: 'bg-indigo-500/15 border-indigo-400/35 text-indigo-200' },
  { key: 'cyan', dot: 'bg-sky-400', activeBg: 'bg-sky-500/15 border-sky-400/35 text-sky-200' },
  { key: 'emerald', dot: 'bg-emerald-400', activeBg: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200' },
  { key: 'amber', dot: 'bg-amber-400', activeBg: 'bg-amber-500/15 border-amber-400/35 text-amber-200' },
  { key: 'rose', dot: 'bg-rose-400', activeBg: 'bg-rose-500/15 border-rose-400/35 text-rose-200' },
];

interface SidebarProps {
  t: TranslationSchema;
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
  onCollapseDesktop?: () => void;
  generalAiIcon?: React.ReactNode;
}

export function Sidebar({
  t,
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
  onCollapseDesktop,
  generalAiIcon,
}: SidebarProps) {
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlValue, setUrlValue] = useState('');
  const [searchFilter, setSearchFilter] = useState('');

  const [showFolderForm, setShowFolderForm] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [folderColor, setFolderColor] = useState('violet');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);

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

  const filteredDocuments = useMemo(() => {
    const byFolder =
      selectedFolderId === 'all'
        ? documents
        : documents.filter((d) => d.folder_id === selectedFolderId);

    const q = searchFilter.trim().toLowerCase();
    if (!q) return byFolder;
    return byFolder.filter((d) => d.title.toLowerCase().includes(q));
  }, [documents, selectedFolderId, searchFilter]);

  const getColorStyle = (colorKey: string) =>
    FOLDER_COLORS.find((c) => c.key === colorKey) || FOLDER_COLORS[0];

  return (
    <aside className="flex flex-col w-full h-full min-h-0">
      {/* Panel Header */}
      <div className="h-12 px-4 border-b border-white/[0.06] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-semibold tracking-tight text-[#ECEEF2] truncate">
            {t.libraryTitle}
          </span>
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-white/[0.05] text-[#969CA8] shrink-0">
            {documents.length}
          </span>
        </div>
        {onCollapseDesktop && (
          <button
            type="button"
            onClick={onCollapseDesktop}
            className="p-1.5 rounded-lg text-[#7E8594] hover:text-[#ECEEF2] hover:bg-white/[0.06] transition cursor-pointer shrink-0"
            aria-label="Collapse Sources"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Primary Pill Actions */}
      <div className="p-3.5 space-y-2.5 shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          onChange={onFileInputChange}
          className="hidden"
        />

        {isUploading ? (
          <div className="flex items-center gap-2">
            <div className="flex-1 py-2 px-3 rounded-full bg-indigo-500/15 border border-indigo-400/25 text-indigo-200 font-medium text-xs flex items-center justify-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span className="truncate">{t.uploadingBtn}</span>
            </div>
            <button
              type="button"
              onClick={onCancelUploadOrIndexing}
              className="px-2.5 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 text-xs font-medium flex items-center gap-1 transition cursor-pointer"
              title={t.stopBtn}
              aria-label={t.stopBtn}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group py-2 px-2.5 rounded-full bg-[#ECEEF2] hover:bg-white text-[#0B0C0F] font-semibold text-[11.5px] flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 transition-transform group-hover:rotate-90 shrink-0" />
              <span className="truncate">{t.uploadBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowUrlInput((prev) => !prev)}
              className={`py-2 px-2.5 rounded-full text-[11.5px] font-medium flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                showUrlInput
                  ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                  : 'bg-[#1C2028] hover:bg-[#232732] border-white/[0.08] text-[#D7DBE3]'
              }`}
            >
              <Link2 className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="truncate">{t.addUrlBtn}</span>
            </button>
          </div>
        )}

        {showUrlInput && !isUploading && (
          <form
            onSubmit={handleUrlSubmit}
            className="animate-popover p-2.5 rounded-2xl bg-[#191C23] border border-white/[0.1] space-y-2"
          >
            <input
              type="url"
              required
              dir="ltr"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              placeholder={t.urlPlaceholder}
              disabled={isIngestingUrl}
              className="w-full px-3 py-1.5 rounded-xl bg-black/35 border border-white/[0.08] text-xs text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none focus:border-sky-400/50"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                disabled={isIngestingUrl || !urlValue.trim()}
                className="flex-1 py-1.5 px-2.5 rounded-xl bg-sky-500/90 hover:bg-sky-400 disabled:opacity-40 text-[#0B0C0F] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                {isIngestingUrl ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>{t.ingestingUrlBtn}</span>
                  </>
                ) : (
                  <span>{t.ingestUrlSubmit}</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowUrlInput(false)}
                className="p-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-[#8A91A0] hover:text-white transition cursor-pointer"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* Inline Library Search Filter + Quick New Folder Action */}
        <div className="flex items-center gap-1.5">
          <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl bg-[#191C23] border border-white/[0.06] focus-within:border-white/[0.16] transition">
            <Search className="w-3.5 h-3.5 text-[#6E7585] shrink-0" />
            <input
              type="text"
              dir="auto"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder={t.tabSearch}
              className="w-full bg-transparent text-xs text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none"
            />
            {searchFilter && (
              <button
                type="button"
                onClick={() => setSearchFilter('')}
                className="text-[#6E7585] hover:text-white cursor-pointer"
                aria-label="Clear filter"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFolderForm((prev) => !prev)}
            title={t.newFolderTooltip}
            aria-label={t.newFolderTooltip}
            className={`h-[34px] w-[34px] rounded-xl border flex items-center justify-center shrink-0 transition cursor-pointer ${
              showFolderForm
                ? 'bg-indigo-500/15 border-indigo-400/35 text-indigo-200'
                : 'bg-[#191C23] hover:bg-[#232732] border-white/[0.06] text-[#7E8594] hover:text-[#ECEEF2]'
            }`}
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Indexing Progress Card */}
        {backgroundJob && backgroundJob.status === 'indexing' && (
          <div className="p-2.5 rounded-xl bg-[#191C23] border border-sky-400/20">
            <div className="flex items-center justify-between text-[11px] mb-1.5 gap-2">
              <span className="text-sky-300 font-medium truncate">{backgroundJob.step}</span>
              <button
                type="button"
                onClick={onCancelUploadOrIndexing}
                className="shrink-0 px-1.5 py-0.5 rounded-md bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 text-[10px] font-medium flex items-center gap-0.5 transition cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>{t.stopBtn}</span>
              </button>
            </div>
            <div className="w-full h-1 bg-white/[0.08] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#8C9BFF] to-sky-300 transition-all duration-300"
                style={{ width: `${backgroundJob.percent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Folder Form & Filter Chips (rendered only when creating or when folders exist) */}
      {(showFolderForm || folders.length > 0) && (
        <div className="px-3.5 pb-2.5 space-y-2 shrink-0">
          {showFolderForm && (
            <form
              onSubmit={handleFolderSubmit}
              className="animate-popover p-2.5 rounded-2xl bg-[#191C23] border border-white/[0.1] space-y-2"
            >
              <input
                type="text"
                required
                dir="auto"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder={t.folderNamePlaceholder}
                className="w-full px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/[0.08] text-xs text-[#ECEEF2] placeholder:text-[#666D7A] focus:outline-none focus:border-indigo-400/50"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {FOLDER_COLORS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setFolderColor(c.key)}
                      aria-label={c.key}
                      className={`w-3.5 h-3.5 rounded-full ${c.dot} transition cursor-pointer ${
                        folderColor === c.key ? 'ring-2 ring-white/80 scale-110' : 'opacity-55 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="submit"
                    disabled={isCreatingFolder || !folderName.trim()}
                    className="px-2.5 py-1 rounded-lg bg-[#ECEEF2] hover:bg-white disabled:opacity-40 text-[#0B0C0F] text-[11px] font-semibold cursor-pointer"
                  >
                    {t.createFolderBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFolderForm(false)}
                    className="p-1 rounded-lg text-[#7E8594] hover:text-white cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </form>
          )}

          {folders.length > 0 && (
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setSelectedFolderId('all')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${
                  selectedFolderId === 'all'
                    ? 'bg-white/[0.11] border-white/[0.16] text-[#ECEEF2]'
                    : 'bg-transparent border-white/[0.06] text-[#8A91A0] hover:text-[#ECEEF2] hover:bg-white/[0.04]'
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
                    className={`group/f inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${
                      active
                        ? cStyle.activeBg
                        : 'bg-transparent border-white/[0.06] text-[#969CA8] hover:text-[#ECEEF2] hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${cStyle.dot} shrink-0`} />
                    <span className="truncate max-w-[90px]" dir="auto">
                      {folder.name}
                    </span>
                    <span className="text-[10px] opacity-65">{folder.document_count}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(t.deleteFolderConfirm)) {
                          onDeleteFolder(folder.id);
                        }
                      }}
                      className="opacity-0 group-hover/f:opacity-100 text-[#8A91A0] hover:text-rose-300 transition cursor-pointer"
                      aria-label="Delete folder"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Documents List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 space-y-1">
        {filteredDocuments.length === 0 ? (
          <div className="mt-6 px-3 py-6 rounded-2xl border border-dashed border-white/[0.08] text-center">
            <Folder className="w-5 h-5 text-[#5E6573] mx-auto mb-2" />
            <p className="text-[11.5px] leading-relaxed text-[#7E8594]">{t.emptyLibrary}</p>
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
                className={`group relative flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl cursor-pointer transition-all border ${
                  isSelected
                    ? 'bg-white/[0.075] border-white/[0.11] text-[#ECEEF2]'
                    : 'border-transparent hover:bg-white/[0.04] text-[#B8BEC9] hover:text-[#ECEEF2]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                      isSelected
                        ? 'bg-indigo-500/15 border-indigo-400/25 text-indigo-300'
                        : 'bg-[#1C2028] border-white/[0.05] text-[#8A91A0]'
                    }`}
                  >
                    {isUrl ? (
                      <Globe className="w-3.5 h-3.5 text-sky-300" />
                    ) : (
                      <FileText className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-medium truncate" dir="auto">
                      {doc.title}
                    </p>
                    <div className="flex items-center gap-1.5 text-[10.5px] text-[#6E7585] mt-0.5">
                      <span>
                        {doc.total_pages} {t.pages}
                      </span>
                      {docFolder && docFolderStyle && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/[0.04] text-[#969CA8] text-[10px] truncate max-w-[85px]">
                          <span className={`w-1.5 h-1.5 rounded-full ${docFolderStyle.dot}`} />
                          <span className="truncate">{docFolder.name}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className="flex items-center gap-0.5 shrink-0"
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
                        aria-label={docFolder?.name || t.noFolderOption}
                        className="w-6 h-6 opacity-0 absolute inset-0 cursor-pointer"
                      >
                        <option value="" className="bg-[#171A21] text-[#ECEEF2]">
                          {t.noFolderOption}
                        </option>
                        {folders.map((f) => (
                          <option
                            key={f.id}
                            value={f.id}
                            className="bg-[#171A21] text-[#ECEEF2]"
                          >
                            {f.name}
                          </option>
                        ))}
                      </select>
                      <div className="p-1.5 rounded-lg hover:bg-white/[0.08] text-[#7E8594] hover:text-[#ECEEF2] pointer-events-none">
                        <Folder className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={(e) => onDeleteDocument(doc.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-rose-500/15 text-[#7E8594] hover:text-rose-300 transition cursor-pointer"
                    title="Delete document"
                    aria-label="Delete document"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Single Primary General AI Entry Point */}
      <div className="p-3 border-t border-white/[0.06] shrink-0">
        <button
          type="button"
          onClick={onOpenStandaloneGeneralAI}
          className={`w-full py-2.5 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-2 border transition cursor-pointer ${
            standaloneGeneralMode
              ? 'bg-emerald-500/14 border-emerald-400/40 text-emerald-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
              : 'bg-[#191C23] hover:bg-[#20242D] border-white/[0.06] hover:border-emerald-400/25 text-[#B8BEC9] hover:text-emerald-200'
          }`}
        >
          {generalAiIcon ?? <Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
          <span className="truncate">{t.scopeGeneral}</span>
        </button>
      </div>
    </aside>
  );
}