import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  ChevronDown,
  Download,
  Eraser,
  FileText,
  Globe,
  GraduationCap,
  Layers,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Network,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Scale,
  ScrollText,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ActiveTab,
  ChatMessage,
  ChatSessionItem,
  ComparisonResult,
  DocumentItem,
  ExactSearchResult,
  FlashcardItem,
  FolderItem,
  JobStatus,
  LangCode,
  MindMapTree,
  NoteItem,
  QuizItem,
  ResearchReport,
  SavedMindMap,
  SearchScope,
} from './types';
import { TRANSLATIONS } from './i18n/translations';
import { apiFetch } from './services/api';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthScreen } from './components/auth/AuthScreen';
import { Sidebar } from './components/sidebar/Sidebar';
import { WelcomeScreen } from './components/welcome/WelcomeScreen';
import { PdfViewerPane } from './components/pdf/PdfViewerPane';
import { ArticleViewerPane } from './components/pdf/ArticleViewerPane';
import { ChatTab } from './components/chat/ChatTab';
import { SummaryTab } from './components/tabs/SummaryTab';
import { StudyTab } from './components/tabs/StudyTab';
import { SearchTab } from './components/tabs/SearchTab';
import { MindMapTab } from './components/tabs/MindMapTab';
import { CompareTab } from './components/tabs/CompareTab';
import { ReportTab } from './components/tabs/ReportTab';
import { NotesTab } from './components/tabs/NotesTab';
import { GeneralAiGlyph } from './components/common/GeneralAiGlyph';
import { AmbientStarfield } from './components/common/AmbientStarfield';
import {
  buildFullChatMarkdown,
  downloadMarkdownFile,
  exportAsDocx,
  exportAsPdf,
} from './utils/exportUtils';

const LANG_OPTIONS: { code: LangCode; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'fr', label: 'FR' },
  { code: 'ar', label: 'عربي' },
];

const DEFAULT_SIDEBAR_WIDTH = 248;
const MIN_SIDEBAR_WIDTH = 216;
const MAX_SIDEBAR_WIDTH = 360;

const DEFAULT_STUDIO_WIDTH = 236;
const MIN_STUDIO_WIDTH = 204;
const MAX_STUDIO_WIDTH = 330;

const DEFAULT_READER_RATIO = 0.48;
const MIN_READER_RATIO = 0.28;
const MAX_READER_RATIO = 0.72;

type ResizeTarget = 'sidebar' | 'reader' | 'studio' | null;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function readStoredNumber(key: string, fallback: number, min: number, max: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback;
  } catch {
    return fallback;
  }
}

function FolioMindLogo({ className = 'w-6 h-6' }: { className?: string }) {
  const gradId = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ECEEF2" />
          <stop offset="55%" stopColor="#94A3FF" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </linearGradient>
      </defs>
      <path
        d="M5 10.5C5 8.567 6.567 7 8.5 7H14C15.105 7 16 7.895 16 9V25C16 23.895 15.105 23 14 23H7.5C6.119 23 5 21.881 5 20.5V10.5Z"
        stroke={`url(#${gradId})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27 10.5C27 8.567 25.433 7 23.5 7H18C16.895 7 16 7.895 16 9V25C16 23.895 16.895 23 18 23H24.5C25.881 23 27 21.881 27 20.5V10.5Z"
        stroke={`url(#${gradId})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 2.5L17.1 5.4L20 6.5L17.1 7.6L16 10.5L14.9 7.6L12 6.5L14.9 5.4L16 2.5Z"
        fill="#ECEEF2"
      />
    </svg>
  );
}

interface ExportDropdownProps {
  messages: ChatMessage[];
  exportTitle: string;
  exportBaseName: string;
  lang: LangCode;
  variant: 'assistant' | 'general';
  modeLabel: string;
}

function ExportDropdown({
  messages,
  exportTitle,
  exportBaseName,
  lang,
  variant,
  modeLabel,
}: ExportDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11px] font-medium text-[#D7DBE3] hover:text-white transition cursor-pointer"
        aria-expanded={isOpen}
        aria-haspopup="menu"
      >
        <Download className="w-3 h-3" />
        <span>Export</span>
        <ChevronDown className="w-3 h-3 opacity-70" />
      </button>

      {isOpen && (
  <div
    role="menu"
    onMouseDown={(e) => e.stopPropagation()}
    className="animate-popover absolute end-0 mt-1.5 w-40 rounded-xl bg-[#1A1D24] border border-white/[0.1] shadow-2xl p-1 z-50"
  >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              downloadMarkdownFile(
                `${exportBaseName}.md`,
                `# ${exportTitle}\n\n---\n\n` + buildFullChatMarkdown(messages)
              );
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] text-[#D7DBE3] hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-300" />
            <span>Markdown (.md)</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              exportAsDocx(
                exportTitle,
                buildFullChatMarkdown(messages),
                `${exportBaseName}.doc`,
                lang
              );
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] text-[#D7DBE3] hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-sky-300" />
            <span>Word (.doc)</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              exportAsPdf(exportTitle, buildFullChatMarkdown(messages), lang, {
                messages,
                variant,
                modeLabel,
              });
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] text-[#D7DBE3] hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-300" />
            <span>PDF (.pdf)</span>
          </button>
        </div>
      )}
    </div>
  );
}

function WorkspaceApp() {
  const { user, isLoading, logout } = useAuth();

  const [lang, setLang] = useState<LangCode>(() => {
    const saved = localStorage.getItem('foliomind_lang');
    return saved === 'en' || saved === 'fr' || saved === 'ar' ? saved : 'en';
  });
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    localStorage.setItem('foliomind_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = t.dir;
  }, [lang, t.dir]);

  // Responsive panel layout & resizable dimensions
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobileStudioOpen, setIsMobileStudioOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'studio' | 'reader'>('studio');

  const [isSourcesOpen, setIsSourcesOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isStudioOpen, setIsStudioOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1360 : true
  );
  const [showReader, setShowReader] = useState<boolean>(true);

  const [sidebarWidth, setSidebarWidth] = useState<number>(() =>
    readStoredNumber('fm_sidebar_width', DEFAULT_SIDEBAR_WIDTH, MIN_SIDEBAR_WIDTH, MAX_SIDEBAR_WIDTH)
  );
  const [studioWidth, setStudioWidth] = useState<number>(() =>
    readStoredNumber('fm_studio_width', DEFAULT_STUDIO_WIDTH, MIN_STUDIO_WIDTH, MAX_STUDIO_WIDTH)
  );
  const [readerRatio, setReaderRatio] = useState<number>(() =>
    readStoredNumber('fm_reader_ratio', DEFAULT_READER_RATIO, MIN_READER_RATIO, MAX_READER_RATIO)
  );

  const [activeResize, setActiveResize] = useState<ResizeTarget>(null);
  const mainSplitRef = useRef<HTMLElement>(null);
  const resizeStateRef = useRef<{
    target: Exclude<ResizeTarget, null>;
    startX: number;
    startValue: number;
    containerWidth: number;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('fm_sidebar_width', String(Math.round(sidebarWidth)));
    } catch {
      // ignore storage errors
    }
  }, [sidebarWidth]);

  useEffect(() => {
    try {
      localStorage.setItem('fm_studio_width', String(Math.round(studioWidth)));
    } catch {
      // ignore storage errors
    }
  }, [studioWidth]);

  useEffect(() => {
    try {
      localStorage.setItem('fm_reader_ratio', readerRatio.toFixed(3));
    } catch {
      // ignore storage errors
    }
  }, [readerRatio]);

  const startResize = useCallback(
    (target: Exclude<ResizeTarget, null>, e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      const startValue =
        target === 'sidebar'
          ? sidebarWidth
          : target === 'studio'
            ? studioWidth
            : readerRatio;
      const containerWidth = mainSplitRef.current?.getBoundingClientRect().width || 1000;

      resizeStateRef.current = {
        target,
        startX: e.clientX,
        startValue,
        containerWidth,
      };
      setActiveResize(target);
      document.body.classList.add('fm-resizing');
    },
    [sidebarWidth, studioWidth, readerRatio]
  );

  useEffect(() => {
    if (!activeResize) return;
    const dirSign = t.dir === 'rtl' ? -1 : 1;

    const handlePointerMove = (e: PointerEvent) => {
      const state = resizeStateRef.current;
      if (!state) return;
      const deltaX = (e.clientX - state.startX) * dirSign;

      if (state.target === 'sidebar') {
        setSidebarWidth(clamp(state.startValue + deltaX, MIN_SIDEBAR_WIDTH, MAX_SIDEBAR_WIDTH));
      } else if (state.target === 'studio') {
        setStudioWidth(clamp(state.startValue - deltaX, MIN_STUDIO_WIDTH, MAX_STUDIO_WIDTH));
      } else if (state.target === 'reader') {
        const nextRatio = state.startValue + deltaX / Math.max(320, state.containerWidth);
        setReaderRatio(clamp(nextRatio, MIN_READER_RATIO, MAX_READER_RATIO));
      }
    };

    const handlePointerUp = () => {
      resizeStateRef.current = null;
      setActiveResize(null);
      document.body.classList.remove('fm-resizing');
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      document.body.classList.remove('fm-resizing');
    };
  }, [activeResize, t.dir]);

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleGlobalKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsUserMenuOpen(false);
        setIsMobileSidebarOpen(false);
        setIsMobileStudioOpen(false);
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b' && !event.shiftKey && !event.altKey) {
        const target = event.target as HTMLElement | null;
        const isEditable =
          target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.isContentEditable;
        if (!isEditable && window.innerWidth >= 1024) {
          event.preventDefault();
          setIsSourcesOpen((prev) => !prev);
        }
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleGlobalKeys);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleGlobalKeys);
    };
  }, []);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all');

  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [standaloneGeneralMode, setStandaloneGeneralMode] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat');
  const [searchScope, setSearchScope] = useState<SearchScope>('single');
  const [pdfPage, setPdfPage] = useState<number>(1);

  // Multi-Session Chats State
  const [sessions, setSessions] = useState<ChatSessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [isIngestingUrl, setIsIngestingUrl] = useState(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [backgroundJob, setBackgroundJob] = useState<JobStatus | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuestion, setInputQuestion] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Study Kit State
  const [studySubTab, setStudySubTab] = useState<'quiz' | 'flashcards'>('quiz');
  const [studyTopic, setStudyTopic] = useState('');
  const [isGeneratingStudyKit, setIsGeneratingStudyKit] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizItem[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  // Exact Search State
  const [keywordQuery, setKeywordQuery] = useState('');
  const [lastSearchedTerm, setLastSearchedTerm] = useState('');
  const [exactResults, setExactResults] = useState<ExactSearchResult[]>([]);
  const [isSearchingKeywords, setIsSearchingKeywords] = useState(false);

  // Mind Map State
  const [mindMapTree, setMindMapTree] = useState<MindMapTree | null>(null);
  const [mindMapTopic, setMindMapTopic] = useState('');
  const [isGeneratingMindMap, setIsGeneratingMindMap] = useState(false);

  // Comparative Analysis & Evidence Matrix State
  const [compareQuery, setCompareQuery] = useState('');
  const [targetA, setTargetA] = useState('');
  const [targetB, setTargetB] = useState('');
  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  // Research Report Builder State
  const [reportTopic, setReportTopic] = useState('');
  const [reportStyle, setReportStyle] = useState<'academic' | 'executive' | 'literature'>('academic');
  const [researchReport, setResearchReport] = useState<ResearchReport | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);

  // Smart Notes & Bookmarks State
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [isSavingNote, setIsSavingNote] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (user) {
      fetchFolders();
      fetchDocuments();
    } else {
      setDocuments([]);
      setFolders([]);
      setSelectedFolderId('all');
      setSelectedDoc(null);
      setSessions([]);
      setActiveSessionId(null);
      setMessages([]);
      setMindMapTree(null);
      setComparisonResult(null);
      setResearchReport(null);
      setNotes([]);
      setStandaloneGeneralMode(false);
    }
  }, [user?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!isStreaming) return;
    const start = Date.now();
    setElapsedSeconds(0);
    const interval = setInterval(() => {
      setElapsedSeconds(Number(((Date.now() - start) / 1000).toFixed(1)));
    }, 100);
    return () => clearInterval(interval);
  }, [isStreaming]);

  useEffect(() => {
    if (!selectedDoc || !backgroundJob || backgroundJob.status !== 'indexing') return;
    let cancelled = false;
    let failures = 0;
    const docId = selectedDoc.id;

    const timer = setInterval(async () => {
      try {
        const res = await apiFetch(`/api/documents/${docId}/status`);
        if (!res.ok) {
          failures += 1;
          if (failures >= 5) clearInterval(timer);
          return;
        }
        failures = 0;
        const job: JobStatus = await res.json();
        if (cancelled) return;
        setBackgroundJob(job);

        if (job.status === 'ready') {
          clearInterval(timer);
          const docRes = await apiFetch(`/api/documents/${docId}`);
          if (docRes.ok && !cancelled) {
            const refreshed: DocumentItem = await docRes.json();
            setSelectedDoc((prev) => (prev?.id === docId ? refreshed : prev));
          }
        } else if (job.status === 'error' || job.status === 'cancelled') {
          clearInterval(timer);
        }
      } catch {
        failures += 1;
        if (failures >= 5) clearInterval(timer);
      }
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [selectedDoc?.id, backgroundJob?.status]);

  const fetchFolders = async () => {
    try {
      const res = await apiFetch('/api/folders');
      if (res.ok) {
        const data: FolderItem[] = await res.json();
        setFolders(data);
      }
    } catch (err) {
      console.error('Error fetching folders:', err);
    }
  };

  const handleCreateFolder = async (name: string, color: string): Promise<boolean> => {
    try {
      const res = await apiFetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color }),
      });
      if (!res.ok) return false;
      const created: FolderItem = await res.json();
      setFolders((prev) => [...prev, created]);
      setSelectedFolderId(created.id);
      return true;
    } catch {
      return false;
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    try {
      await apiFetch(`/api/folders/${folderId}`, { method: 'DELETE' });
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      setDocuments((prev) =>
        prev.map((d) => (d.folder_id === folderId ? { ...d, folder_id: null } : d))
      );
      if (selectedFolderId === folderId) {
        setSelectedFolderId('all');
      }
    } catch (err) {
      console.error('Delete folder error:', err);
    }
  };

  const handleAssignDocumentFolder = async (docId: string, folderId: string | null) => {
    try {
      const res = await apiFetch(`/api/documents/${docId}/folder`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder_id: folderId }),
      });
      if (res.ok) {
        setDocuments((prev) =>
          prev.map((d) => (d.id === docId ? { ...d, folder_id: folderId } : d))
        );
        await fetchFolders();
      }
    } catch (err) {
      console.error('Assign folder error:', err);
    }
  };

  const isUuid = (val: string) => /^[0-9a-f-]{36}$/i.test(val);

  const fetchDocuments = async (autoSelect = true) => {
    try {
      const res = await apiFetch('/api/documents');
      if (!res.ok) return;
      const data: DocumentItem[] = await res.json();
      setDocuments(data);
      if (autoSelect && data.length > 0 && !selectedDoc && !standaloneGeneralMode) {
        selectDocument(data[0].id);
      }
    } catch (err) {
      console.error('Error fetching documents:', err);
    }
  };

  const loadSavedMindMapForDoc = async (docId: string, scopeVal: SearchScope) => {
    try {
      const effectiveScope = scopeVal === 'all' ? 'all' : 'single';
      const res = await apiFetch(`/api/documents/${docId}/mindmap?scope=${effectiveScope}`);
      if (res.ok) {
        const data: { mindmap: SavedMindMap | null } = await res.json();
        setMindMapTree(data.mindmap ? data.mindmap.tree : null);
        setMindMapTopic(data.mindmap?.topic || '');
      } else {
        setMindMapTree(null);
      }
    } catch {
      setMindMapTree(null);
    }
  };

  const loadNotesForDoc = async (docId: string) => {
    try {
      const res = await apiFetch(`/api/documents/${docId}/notes?scope=all`);
      if (res.ok) {
        const data: NoteItem[] = await res.json();
        setNotes(data);
      }
    } catch {
      // ignore
    }
  };

  const handleAddNote = async (payload: {
    page_number: number;
    title: string;
    content: string;
    tag: 'quote' | 'insight' | 'question' | 'reference';
  }): Promise<boolean> => {
    if (!selectedDoc) return false;
    setIsSavingNote(true);
    try {
      const res = await apiFetch(`/api/documents/${selectedDoc.id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return false;
      const created: NoteItem = await res.json();
      setNotes((prev) => [created, ...prev]);
      return true;
    } catch {
      return false;
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await apiFetch(`/api/notes/${noteId}`, { method: 'DELETE' });
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    } catch {
      // ignore
    }
  };

  const loadSessionsForContext = async (docId: string | null) => {
    const endpoint = docId ? `/api/documents/${docId}/sessions` : '/api/general/sessions';
    const res = await apiFetch(endpoint);
    if (!res.ok) return;
    const list: ChatSessionItem[] = await res.json();
    setSessions(list);
    if (list.length > 0) {
      const targetId = list[0].id;
      setActiveSessionId(targetId);
      const msgRes = await apiFetch(`/api/sessions/${targetId}/messages`);
      if (msgRes.ok) {
        const saved: ChatMessage[] = await msgRes.json();
        setMessages(saved);
      } else {
        setMessages([]);
      }
    } else {
      setActiveSessionId(null);
      setMessages([]);
    }
  };

  const refreshSessionsListOnly = async (docId: string | null) => {
    try {
      const endpoint = docId ? `/api/documents/${docId}/sessions` : '/api/general/sessions';
      const res = await apiFetch(endpoint);
      if (res.ok) {
        const list: ChatSessionItem[] = await res.json();
        setSessions(list);
      }
    } catch {
      // ignore
    }
  };

  const handleSelectSession = async (sessionId: string) => {
    if (sessionId === activeSessionId || isStreaming) return;
    setActiveSessionId(sessionId);
    try {
      const msgRes = await apiFetch(`/api/sessions/${sessionId}/messages`);
      if (msgRes.ok) {
        const saved: ChatMessage[] = await msgRes.json();
        setMessages(saved);
      } else {
        setMessages([]);
      }
    } catch {
      setMessages([]);
    }
  };

  const handleCreateSession = async () => {
    if (isStreaming) return;
    const endpoint = selectedDoc
      ? `/api/documents/${selectedDoc.id}/sessions`
      : '/api/general/sessions';
    try {
      const res = await apiFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const created: ChatSessionItem = await res.json();
        setSessions((prev) => [created, ...prev]);
        setActiveSessionId(created.id);
        setMessages([]);
      }
    } catch (err) {
      console.error('Create session error:', err);
    }
  };

  const handleRenameSession = async (sessionId: string, newTitle: string) => {
    try {
      const res = await apiFetch(`/api/sessions/${sessionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle }),
      });
      if (res.ok) {
        const updated: ChatSessionItem = await res.json();
        setSessions((prev) =>
          prev.map((s) => (s.id === sessionId ? { ...s, title: updated.title } : s))
        );
      }
    } catch (err) {
      console.error('Rename session error:', err);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await apiFetch(`/api/sessions/${sessionId}`, { method: 'DELETE' });
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (activeSessionId === sessionId) {
        if (remaining.length > 0) {
          await handleSelectSession(remaining[0].id);
        } else {
          await loadSessionsForContext(selectedDoc ? selectedDoc.id : null);
        }
      }
    } catch (err) {
      console.error('Delete session error:', err);
    }
  };

  const handleStopStreaming = () => {
    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
      chatAbortRef.current = null;
      setIsStreaming(false);
    }
  };

  const selectDocument = async (docId: string) => {
    handleStopStreaming();
    setMessages([]);
    try {
      const res = await apiFetch(`/api/documents/${docId}`);
      if (!res.ok) return;
      const fullDoc: DocumentItem = await res.json();
      setStandaloneGeneralMode(false);
      setIsMobileSidebarOpen(false);
      setSelectedDoc(fullDoc);
      const nextScope: SearchScope = searchScope === 'general' ? 'single' : searchScope;
      if (searchScope === 'general') setSearchScope('single');
      setBackgroundJob(fullDoc.job || { status: 'ready', percent: 100, step: 'Indexed' });
      setPdfPage(1);
      setQuizQuestions([]);
      setSelectedAnswers({});
      setFlashcards([]);
      setCurrentCardIndex(0);
      setIsCardFlipped(false);
      setExactResults([]);
      setLastSearchedTerm('');
      setMindMapTree(null);
      setComparisonResult(null);
      setResearchReport(null);

      await Promise.all([
        loadSessionsForContext(docId),
        loadSavedMindMapForDoc(docId, nextScope),
        loadNotesForDoc(docId),
      ]);
    } catch (err) {
      console.error('Error loading document details:', err);
    }
  };

  const openStandaloneGeneralAI = async () => {
    handleStopStreaming();
    setMessages([]);
    setSelectedDoc(null);
    setStandaloneGeneralMode(true);
    setIsMobileSidebarOpen(false);
    setIsMobileStudioOpen(false);
    setSearchScope('general');
    setActiveTab('chat');
    await loadSessionsForContext(null);
  };

  const findDocByTitle = (rawTitle: string): DocumentItem | undefined => {
    const clean = rawTitle.replace(/\.pdf$/i, '').trim().toLowerCase();
    return documents.find((d) => {
      const candidate = d.title.replace(/\.pdf$/i, '').trim().toLowerCase();
      return candidate === clean || candidate.includes(clean) || clean.includes(candidate);
    });
  };

  const jumpToPage = (page: number) => {
    if (!selectedDoc) return;
    const validPage = Math.max(1, Math.min(page, selectedDoc.total_pages));
    setPdfPage(validPage);
    if (window.innerWidth < 1024) {
      setMobilePane('reader');
    } else if (!showReader) {
      setShowReader(true);
    }
  };

  const jumpToDocumentAndPage = async (docId: string | undefined, page: number) => {
    if (!docId || docId === selectedDoc?.id) {
      jumpToPage(page);
      return;
    }

    handleStopStreaming();
    setMessages([]);
    try {
      const res = await apiFetch(`/api/documents/${docId}`);
      if (!res.ok) return;
      const fullDoc: DocumentItem = await res.json();
      setSelectedDoc(fullDoc);
      setBackgroundJob(fullDoc.job || { status: 'ready', percent: 100, step: 'Indexed' });
      const validPage = Math.max(1, Math.min(page, fullDoc.total_pages));
      setPdfPage(validPage);
      if (window.innerWidth < 1024) {
        setMobilePane('reader');
      } else if (!showReader) {
        setShowReader(true);
      }
      await Promise.all([
        loadSessionsForContext(docId),
        loadSavedMindMapForDoc(docId, searchScope),
        loadNotesForDoc(docId),
      ]);
    } catch (err) {
      console.error('Cross-document jump error:', err);
    }
  };

  const handleClearChat = async () => {
    if (isStreaming) return;
    setMessages([]);
    try {
      if (activeSessionId) {
        await apiFetch(`/api/sessions/${activeSessionId}/messages`, { method: 'DELETE' });
      } else if (selectedDoc) {
        await apiFetch(`/api/documents/${selectedDoc.id}/messages`, { method: 'DELETE' });
      } else if (standaloneGeneralMode) {
        await apiFetch('/api/general/messages', { method: 'DELETE' });
      }
    } catch (err) {
      console.error('Clear chat error:', err);
    }
    await refreshSessionsListOnly(selectedDoc ? selectedDoc.id : null);
  };

  const handleRegenerateSummary = async () => {
    if (!selectedDoc || isGeneratingSummary) return;
    setIsGeneratingSummary(true);
    try {
      const res = await apiFetch(`/api/documents/${selectedDoc.id}/summary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: lang }),
      });
      if (res.ok) {
        const data = await res.json();
        setSelectedDoc((prev) => (prev ? { ...prev, summary: data.summary } : prev));
      }
    } catch (err) {
      console.error('Summary generation error:', err);
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  const handleGenerateStudyKit = async () => {
    if (!selectedDoc || isGeneratingStudyKit) return;
    setIsGeneratingStudyKit(true);
    try {
      const effectiveScope = searchScope === 'all' ? 'all' : 'single';
      const res = await apiFetch(`/api/documents/${selectedDoc.id}/study-kit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: lang,
          scope: effectiveScope,
          topic: studyTopic,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.detail || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setQuizQuestions(data.quiz || []);
      setSelectedAnswers({});
      setFlashcards(data.flashcards || []);
      setCurrentCardIndex(0);
      setIsCardFlipped(false);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Error generating quiz and flashcards.');
    } finally {
      setIsGeneratingStudyKit(false);
    }
  };

  const handleGenerateMindMap = async () => {
    if (!selectedDoc || isGeneratingMindMap) return;
    setIsGeneratingMindMap(true);
    try {
      const effectiveScope = searchScope === 'all' ? 'all' : 'single';
      const res = await apiFetch(`/api/documents/${selectedDoc.id}/mindmap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: lang,
          scope: effectiveScope,
          topic: mindMapTopic,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.detail || `HTTP ${res.status}`);
      }
      const data: { mindmap: SavedMindMap } = await res.json();
      setMindMapTree(data.mindmap.tree);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Error generating mind map.');
    } finally {
      setIsGeneratingMindMap(false);
    }
  };

  const handleRunComparison = async () => {
    if (!selectedDoc || !compareQuery.trim() || isComparing) return;
    setIsComparing(true);
    try {
      const effectiveScope = searchScope === 'single' ? 'single' : 'all';
      const res = await apiFetch(`/api/documents/${selectedDoc.id}/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: compareQuery.trim(),
          target_a: targetA.trim(),
          target_b: targetB.trim(),
          language: lang,
          scope: effectiveScope,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.detail || `HTTP ${res.status}`);
      }
      const data: { comparison: ComparisonResult } = await res.json();
      setComparisonResult(data.comparison);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Error generating comparison.');
    } finally {
      setIsComparing(false);
    }
  };

  const handleGenerateReport = async () => {
    if (!selectedDoc || !reportTopic.trim() || isGeneratingReport) return;
    setIsGeneratingReport(true);
    try {
      const effectiveScope = searchScope === 'single' ? 'single' : 'all';
      const res = await apiFetch(`/api/documents/${selectedDoc.id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: reportTopic.trim(),
          report_style: reportStyle,
          language: lang,
          scope: effectiveScope,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.detail || `HTTP ${res.status}`);
      }
      const data: { report: ResearchReport } = await res.json();
      setResearchReport(data.report);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Error generating research report.');
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleRunExactSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedDoc || !keywordQuery.trim() || isSearchingKeywords) return;

    const q = keywordQuery.trim();
    const effectiveScope = searchScope === 'all' ? 'all' : 'single';
    setIsSearchingKeywords(true);
    try {
      const res = await apiFetch(`/api/documents/${selectedDoc.id}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, scope: effectiveScope }),
      });
      if (res.ok) {
        const data = await res.json();
        setExactResults(data.results || []);
        setLastSearchedTerm(q);
      }
    } catch (err) {
      console.error('Exact search error:', err);
    } finally {
      setIsSearchingKeywords(false);
    }
  };

  const handleShuffleFlashcards = () => {
    if (flashcards.length <= 1) return;
    const shuffled = [...flashcards].sort(() => Math.random() - 0.5);
    setFlashcards(shuffled);
    setCurrentCardIndex(0);
    setIsCardFlipped(false);
  };

  const uploadPdfFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      alert('Please select a valid PDF file.');
      return;
    }

    const controller = new AbortController();
    uploadAbortRef.current = controller;
    setIsUploading(true);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('language', lang);

    try {
      const res = await apiFetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.detail || `HTTP ${res.status}`);
      }

      const newDoc: DocumentItem = await res.json();
      if (isUuid(selectedFolderId)) {
        await handleAssignDocumentFolder(newDoc.id, selectedFolderId);
        newDoc.folder_id = selectedFolderId;
      }
      handleStopStreaming();
      await fetchDocuments(false);
      setStandaloneGeneralMode(false);
      setIsMobileSidebarOpen(false);
      setSelectedDoc(newDoc);
      setSearchScope('single');
      setBackgroundJob(newDoc.job || { status: 'indexing', percent: 15, step: 'Vectorizing...' });
      setPdfPage(1);
      setQuizQuestions([]);
      setFlashcards([]);
      setExactResults([]);
      setMindMapTree(null);
      setComparisonResult(null);
      setResearchReport(null);
      setActiveTab('chat');
      setMobilePane('studio');
      setMessages([]);
      await Promise.all([loadSessionsForContext(newDoc.id), loadNotesForDoc(newDoc.id)]);
    } catch (err: unknown) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        alert(
          err instanceof Error
            ? err.message
            : 'An error occurred while uploading the document.'
        );
      }
    } finally {
      setIsUploading(false);
      uploadAbortRef.current = null;
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const ingestWebUrl = async (url: string): Promise<boolean> => {
    setIsIngestingUrl(true);
    try {
      const res = await apiFetch('/api/documents/ingest-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, language: lang }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.detail || `HTTP ${res.status}`);
      }

      const newDoc: DocumentItem = await res.json();
      if (isUuid(selectedFolderId)) {
        await handleAssignDocumentFolder(newDoc.id, selectedFolderId);
        newDoc.folder_id = selectedFolderId;
      }
      handleStopStreaming();
      await fetchDocuments(false);
      setStandaloneGeneralMode(false);
      setIsMobileSidebarOpen(false);
      setSelectedDoc(newDoc);
      setSearchScope('single');
      setBackgroundJob(newDoc.job || { status: 'indexing', percent: 15, step: 'Vectorizing...' });
      setPdfPage(1);
      setQuizQuestions([]);
      setFlashcards([]);
      setExactResults([]);
      setMindMapTree(null);
      setComparisonResult(null);
      setResearchReport(null);
      setActiveTab('chat');
      setMobilePane('studio');
      setMessages([]);
      await Promise.all([loadSessionsForContext(newDoc.id), loadNotesForDoc(newDoc.id)]);
      return true;
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'An error occurred while indexing the URL.');
      return false;
    } finally {
      setIsIngestingUrl(false);
    }
  };

  const handleCancelUploadOrIndexing = async () => {
    if (uploadAbortRef.current) {
      uploadAbortRef.current.abort();
      uploadAbortRef.current = null;
      setIsUploading(false);
      return;
    }

    if (selectedDoc && backgroundJob?.status === 'indexing') {
      const docIdToCancel = selectedDoc.id;
      setBackgroundJob(null);
      try {
        await apiFetch(`/api/documents/${docIdToCancel}/cancel`, { method: 'POST' });
        const updated = documents.filter((d) => d.id !== docIdToCancel);
        setDocuments(updated);
        await fetchFolders();
        if (updated.length > 0) {
          selectDocument(updated[0].id);
        } else {
          setSelectedDoc(null);
          setMessages([]);
        }
      } catch (err) {
        console.error('Cancel error:', err);
      }
    }
  };

  const handleDeleteDocument = async (docId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(t.deleteConfirm)) return;

    try {
      await apiFetch(`/api/documents/${docId}`, { method: 'DELETE' });
      const updated = documents.filter((d) => d.id !== docId);
      setDocuments(updated);
      await fetchFolders();
      if (selectedDoc?.id === docId) {
        setBackgroundJob(null);
        if (updated.length > 0) {
          selectDocument(updated[0].id);
        } else {
          setSelectedDoc(null);
          setMessages([]);
          setMindMapTree(null);
          setComparisonResult(null);
          setResearchReport(null);
        }
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const handleCopyText = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const updateLastMessage = (updater: (msg: ChatMessage) => ChatMessage) => {
    setMessages((prev) => {
      if (prev.length === 0) return prev;
      const lastIndex = prev.length - 1;
      const updatedLast = updater({ ...prev[lastIndex] });
      return [...prev.slice(0, lastIndex), updatedLast];
    });
  };

  const submitQuestion = async (questionText: string, replaceFromIndex?: number) => {
    if (!questionText.trim() || (!selectedDoc && !standaloneGeneralMode) || isStreaming) return;

    const question = questionText.trim();
    const requestStart = Date.now();
    setInputQuestion('');

    const controller = new AbortController();
    chatAbortRef.current = controller;

    const baseMessages =
      replaceFromIndex !== undefined ? messages.slice(0, replaceFromIndex) : messages;
    const historyPayload = baseMessages
      .filter((m) => !m.isError)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages([
      ...baseMessages,
      { role: 'user', text: question },
      { role: 'model', text: '', sources: [], followups: [] },
    ]);
    setIsStreaming(true);

    try {
      const response = await apiFetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          document_id: selectedDoc?.id || null,
          session_id: activeSessionId,
          question,
          history: historyPayload,
          language: lang,
          truncate_from_count: replaceFromIndex !== undefined ? replaceFromIndex : null,
          scope: selectedDoc ? searchScope : 'general',
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.detail || `HTTP ${response.status}`);
      }
      if (!response.body) throw new Error('No stream response from server.');

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      const processLine = (rawLine: string) => {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) return;
        const dataStr = line.slice(5).trim();
        if (!dataStr || dataStr === '[DONE]') return;
        let payload: any;
        try {
          payload = JSON.parse(dataStr);
        } catch {
          return;
        }
        if (payload.type === 'sources') {
          updateLastMessage((m) => ({ ...m, sources: payload.sources }));
        } else if (payload.type === 'meta') {
          updateLastMessage((m) => ({ ...m, modelUsed: payload.model }));
        } else if (payload.type === 'token') {
          updateLastMessage((m) => ({ ...m, text: m.text + payload.text }));
        } else if (payload.type === 'followups') {
          updateLastMessage((m) => ({ ...m, followups: payload.questions }));
        } else if (payload.type === 'done') {
          const totalSec = ((Date.now() - requestStart) / 1000).toFixed(1);
          updateLastMessage((m) => ({ ...m, responseTime: `${totalSec}s` }));
        } else if (payload.type === 'error') {
          updateLastMessage((m) => ({ ...m, text: payload.message, isError: true }));
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) processLine(line);
      }
      if (buffer.trim()) processLine(buffer);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        updateLastMessage((m) => ({ ...m, text: m.text || 'Stopped.' }));
      } else {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        updateLastMessage((m) => ({ ...m, text: `Connection error: ${msg}`, isError: true }));
      }
    } finally {
      setIsStreaming(false);
      chatAbortRef.current = null;
      await refreshSessionsListOnly(selectedDoc ? selectedDoc.id : null);
    }
  };

  const handleRetryMessage = (modelMsgIndex: number) => {
    const prevUserMsg = messages[modelMsgIndex - 1];
    if (prevUserMsg && prevUserMsg.role === 'user') {
      submitQuestion(prevUserMsg.text, modelMsgIndex - 1);
    }
  };

  const selectStudioTool = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobilePane('studio');
    setIsMobileStudioOpen(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B0C0F] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <FolioMindLogo className="w-10 h-10 animate-pulse" />
          <Loader2 className="w-5 h-5 animate-spin text-[#8C9BFF]" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen lang={lang} setLang={setLang} />;
  }

  const initials = user.full_name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const exportTitle = selectedDoc ? selectedDoc.title : 'FolioMind General AI';
  const exportBaseName = selectedDoc
    ? `${selectedDoc.title.replace(/\.pdf$/i, '')}-chat`
    : 'FolioMind-Chat';
  const exportModeLabel = standaloneGeneralMode ? t.scopeGeneral : t.tabChat;

  const studioTools: {
    key: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    chipClass: string;
    activeRing: string;
  }[] = [
    {
      key: 'chat',
      label: t.tabChat,
      icon: MessageSquare,
      chipClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/20',
      activeRing: 'border-indigo-400/45 bg-indigo-500/10',
    },
    {
      key: 'summary',
      label: t.tabSummary,
      icon: Layers,
      chipClass: 'bg-sky-500/15 text-sky-300 border-sky-400/20',
      activeRing: 'border-sky-400/45 bg-sky-500/10',
    },
    {
      key: 'mindmap',
      label: t.tabMindMap,
      icon: Network,
      chipClass: 'bg-violet-500/15 text-violet-300 border-violet-400/20',
      activeRing: 'border-violet-400/45 bg-violet-500/10',
    },
    {
      key: 'report',
      label: t.tabReport,
      icon: ScrollText,
      chipClass: 'bg-pink-500/15 text-pink-300 border-pink-400/20',
      activeRing: 'border-pink-400/45 bg-pink-500/10',
    },
    {
      key: 'compare',
      label: t.tabCompare,
      icon: Scale,
      chipClass: 'bg-amber-500/15 text-amber-300 border-amber-400/20',
      activeRing: 'border-amber-400/45 bg-amber-500/10',
    },
    {
      key: 'study',
      label: t.tabStudy,
      icon: GraduationCap,
      chipClass: 'bg-teal-500/15 text-teal-300 border-teal-400/20',
      activeRing: 'border-teal-400/45 bg-teal-500/10',
    },
    {
      key: 'notes',
      label: t.tabNotes,
      icon: Bookmark,
      chipClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/20',
      activeRing: 'border-emerald-400/45 bg-emerald-500/10',
    },
    {
      key: 'search',
      label: t.tabSearch,
      icon: Search,
      chipClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/20',
      activeRing: 'border-cyan-400/45 bg-cyan-500/10',
    },
  ];

  const activeToolMeta = studioTools.find((tool) => tool.key === activeTab) || studioTools[0];
  const ActiveToolIcon = activeToolMeta.icon;
  const showDesktopStudio = Boolean(selectedDoc) && isStudioOpen;

  const sidebarProps = {
    t,
    documents,
    folders,
    selectedFolderId,
    setSelectedFolderId,
    onCreateFolder: handleCreateFolder,
    onDeleteFolder: handleDeleteFolder,
    onAssignDocumentFolder: handleAssignDocumentFolder,
    selectedDoc,
    standaloneGeneralMode,
    isUploading,
    isIngestingUrl,
    backgroundJob,
    fileInputRef,
    onFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) uploadPdfFile(file);
    },
    onIngestUrl: ingestWebUrl,
    onCancelUploadOrIndexing: handleCancelUploadOrIndexing,
    onOpenStandaloneGeneralAI: openStandaloneGeneralAI,
    onSelectDocument: selectDocument,
    onDeleteDocument: handleDeleteDocument,
    onCollapseDesktop: () => setIsSourcesOpen(false),
    generalAiIcon: <GeneralAiGlyph className="w-4 h-4 shrink-0" />,
  };

  const renderStudioBody = (isDrawer = false) => {
    if (!selectedDoc) return null;

    return (
      <div className="flex flex-col h-full min-h-0">
        <div className="h-12 px-4 border-b border-white/[0.06] flex items-center justify-between shrink-0">
          <span className="text-[13px] font-semibold tracking-tight text-[#ECEEF2]">Studio</span>
          <button
            type="button"
            onClick={() => (isDrawer ? setIsMobileStudioOpen(false) : setIsStudioOpen(false))}
            className="p-1.5 rounded-lg text-[#7E8594] hover:text-[#ECEEF2] hover:bg-white/[0.06] transition cursor-pointer"
            aria-label="Collapse Studio"
          >
            {isDrawer ? <X className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
          {/* Active Document Summary Card */}
          <div className="p-3 rounded-2xl bg-[#1A1D24] border border-white/[0.06] flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-xl bg-indigo-500/15 border border-indigo-400/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-[#9AA8FF]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-[#ECEEF2] truncate" dir="auto">
                {selectedDoc.title}
              </p>
              <p className="text-[10px] text-[#7E8594]">
                {selectedDoc.total_pages} {t.pages}
              </p>
            </div>
          </div>

          {/* 2-Column Bento Tool Grid */}
          <div className="grid grid-cols-2 gap-2">
            {studioTools.map((tool) => {
              const IconComp = tool.icon;
              const isActive = activeTab === tool.key;

              return (
                <button
                  key={tool.key}
                  type="button"
                  onClick={() => selectStudioTool(tool.key)}
                  className={`group flex flex-col items-start gap-2 p-2.5 rounded-2xl border text-start transition-all cursor-pointer ${
                    isActive
                      ? `${tool.activeRing} text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`
                      : 'bg-[#191C23] hover:bg-[#20242D] border-white/[0.055] hover:border-white/[0.12] text-[#D7DBE3]'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-xl border flex items-center justify-center transition-transform group-hover:scale-105 ${tool.chipClass}`}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11.5px] font-medium leading-tight truncate w-full">
                    {tool.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const mainFlexStyle = {
    '--fm-reader-flex': String(readerRatio),
    '--fm-workspace-flex': String(Number((1 - readerRatio).toFixed(3))),
  } as React.CSSProperties;

  return (
    <div
      dir={t.dir}
      className="relative flex flex-col h-screen w-screen bg-[#0B0C0F] text-[#ECEEF2] overflow-hidden font-sans selection:bg-indigo-500/30 selection:text-indigo-100"
    >
      {/* Animated Obsidian Aurora Backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="fm-aurora-1 absolute -top-40 -start-32 w-[38rem] h-[38rem] rounded-full bg-indigo-500/[0.075] blur-[140px]" />
        <div className="fm-aurora-2 absolute top-1/4 end-[-8rem] w-[34rem] h-[34rem] rounded-full bg-sky-500/[0.06] blur-[150px]" />
        <div className="fm-aurora-3 absolute -bottom-44 start-1/3 w-[36rem] h-[36rem] rounded-full bg-violet-500/[0.055] blur-[150px]" />
        <div className="fm-noise-overlay absolute inset-0" />
      </div>

      {/* Unified Minimal Top Header Bar */}
      <header className="relative z-30 h-14 px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0">
        {/* Start: Brand & Context */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-[#ECEEF2] cursor-pointer shrink-0"
            aria-label="Open library"
          >
            <Menu className="w-4 h-4 text-[#9AA8FF]" />
            <span className="hidden sm:inline">{t.mobileLibraryBtn}</span>
          </button>

          {!isSourcesOpen && (
            <button
              type="button"
              onClick={() => setIsSourcesOpen(true)}
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-xl text-[#8A91A0] hover:text-[#ECEEF2] hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] transition cursor-pointer shrink-0"
              aria-label="Expand Sources"
              title="Ctrl+B"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center gap-2.5 shrink-0">
            <FolioMindLogo className="w-6 h-6 shrink-0" />
            <span className="text-[15px] font-semibold tracking-tight text-[#ECEEF2]">
              FolioMind
            </span>
          </div>

          {(selectedDoc || standaloneGeneralMode) && (
            <>
              <span className="hidden sm:inline-block h-4 w-px bg-white/[0.1] mx-1 shrink-0" />
              <div className="hidden sm:flex items-center gap-2 min-w-0">
                <span
                  className="text-[13px] font-medium text-[#B8BEC9] truncate max-w-[200px] md:max-w-[320px]"
                  dir="auto"
                >
                  {selectedDoc ? selectedDoc.title : t.scopeGeneral}
                </span>
                {backgroundJob?.status === 'indexing' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-sky-300 bg-sky-500/12 border border-sky-400/25 px-2 py-0.5 rounded-full shrink-0">
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                    <span>{backgroundJob.percent}%</span>
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* End: View Toggles, Language Switcher, Account Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {selectedDoc && (
            <>
              {/* Mobile Studio/Reader Switch */}
              <div className="flex lg:hidden items-center gap-0.5 bg-[#171A21] p-0.5 rounded-full border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setMobilePane('studio')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                    mobilePane === 'studio'
                      ? 'bg-[#ECEEF2] text-[#0B0C0F]'
                      : 'text-[#8A91A0] hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{t.mobileStudioBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePane('reader')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                    mobilePane === 'reader'
                      ? 'bg-[#ECEEF2] text-[#0B0C0F]'
                      : 'text-[#8A91A0] hover:text-white'
                  }`}
                >
                  <BookOpen className="w-3 h-3" />
                  <span>{t.mobileReaderBtn}</span>
                </button>
              </div>

              {/* Desktop Reader Toggle */}
              <button
                type="button"
                onClick={() => setShowReader((prev) => !prev)}
                className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                  showReader
                    ? 'bg-white/[0.08] border-white/[0.14] text-[#ECEEF2]'
                    : 'bg-transparent border-white/[0.08] text-[#8A91A0] hover:text-[#ECEEF2] hover:bg-white/[0.04]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{t.mobileReaderBtn}</span>
              </button>

              {/* Mobile Studio Tools Drawer Trigger */}
              <button
                type="button"
                onClick={() => setIsMobileStudioOpen(true)}
                className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#171A21] border border-white/[0.08] text-[#B8BEC9] hover:text-white cursor-pointer"
                aria-label="Open Studio tools"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>

              {/* Desktop Studio Toggle (shown only when a document is active) */}
              {!isStudioOpen && (
                <button
                  type="button"
                  onClick={() => setIsStudioOpen(true)}
                  className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#B8BEC9] hover:text-[#ECEEF2] transition cursor-pointer"
                  aria-label="Expand Studio"
                >
                  <PanelRightOpen className="w-3.5 h-3.5" />
                  <span>Studio</span>
                </button>
              )}
            </>
          )}

          {/* Compact Language Switcher */}
          <div className="hidden sm:flex items-center gap-0.5 bg-[#171A21] p-0.5 rounded-full border border-white/[0.07]">
            <Globe className="w-3 h-3 text-[#7E8594] mx-1.5 hidden md:block" />
            {LANG_OPTIONS.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  lang === item.code
                    ? 'bg-white/[0.12] text-[#ECEEF2]'
                    : 'text-[#7E8594] hover:text-[#ECEEF2]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Account Menu */}
          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => setIsUserMenuOpen((prev) => !prev)}
              className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-tr from-[#3B4258] to-[#586592] border border-white/[0.16] text-xs font-semibold text-white hover:brightness-110 transition cursor-pointer"
              aria-label="Account menu"
            >
              {initials || 'U'}
            </button>

            {isUserMenuOpen && (
              <div className="animate-popover absolute end-0 mt-2 w-60 rounded-2xl bg-[#171A21] border border-white/[0.1] shadow-2xl p-2 z-50">
                <div className="px-2.5 py-2 border-b border-white/[0.06] mb-1.5">
                  <p className="text-xs font-semibold text-[#ECEEF2] truncate" dir="auto">
                    {user.full_name}
                  </p>
                  <p className="text-[11px] text-[#7E8594] truncate" dir="ltr">
                    {user.email}
                  </p>
                </div>

                {/* Mobile language switcher inside account menu */}
                <div className="flex sm:hidden items-center justify-between gap-1 px-2 py-1.5 mb-1">
                  {LANG_OPTIONS.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        setLang(item.code);
                        setIsUserMenuOpen(false);
                      }}
                      className={`flex-1 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                        lang === item.code
                          ? 'bg-white/[0.12] text-white'
                          : 'bg-white/[0.03] text-[#8A91A0]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    handleStopStreaming();
                    logout();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/12 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.auth.logoutBtn}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Sources Drawer */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <div className="relative z-10 flex h-full w-[86vw] max-w-[300px] p-2">
            <div className="w-full h-full fm-island rounded-[22px] overflow-hidden relative">
              <Sidebar {...sidebarProps} onCollapseDesktop={() => setIsMobileSidebarOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Mobile Studio Drawer (document mode only) */}
      {selectedDoc && isMobileStudioOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setIsMobileStudioOpen(false)}
          />
          <div className="relative z-10 flex h-full w-[86vw] max-w-[300px] p-2">
            <div className="w-full h-full fm-island rounded-[22px] overflow-hidden">
              {renderStudioBody(true)}
            </div>
          </div>
        </div>
      )}

      {/* Main Resizable Multi-Island Layout */}
      <div className="relative z-10 flex-1 min-h-0 flex px-2.5 sm:px-3.5 pb-3 pt-0.5 overflow-hidden">
        {/* Left Island: Sources Library */}
        {isSourcesOpen && (
          <>
            <div
              className="hidden lg:flex shrink-0 fm-island rounded-[22px] overflow-hidden"
              style={{ width: `${sidebarWidth}px` }}
            >
              <Sidebar {...sidebarProps} />
            </div>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize library panel"
              data-active={activeResize === 'sidebar'}
              onPointerDown={(e) => startResize('sidebar', e)}
              onDoubleClick={() => setSidebarWidth(DEFAULT_SIDEBAR_WIDTH)}
              className="fm-splitter hidden lg:flex w-3 shrink-0 items-center justify-center cursor-col-resize"
            >
              <div className="fm-splitter-pill" />
            </div>
          </>
        )}

        {/* Center Workspace */}
        {selectedDoc ? (
          <main
            ref={mainSplitRef}
            style={mainFlexStyle}
            className="flex-1 min-w-0 min-h-0 flex overflow-hidden"
          >
            {/* Document Reader Pane */}
            <div
              className={`${
                mobilePane === 'reader' ? 'flex' : 'hidden'
              } ${showReader ? 'lg:flex fm-reader-pane' : 'lg:hidden'} ${
                activeResize ? 'pointer-events-none select-none' : ''
              } flex-1 min-w-0 min-h-0 fm-island rounded-[22px] overflow-hidden [&>*]:w-full [&>*]:flex-1`}
            >
              {selectedDoc.source_type === 'url' ? (
                <ArticleViewerPane
                  documentId={selectedDoc.id}
                  documentTitle={selectedDoc.title}
                  sourceUrl={selectedDoc.source_url}
                  totalPages={selectedDoc.total_pages}
                  pdfPage={pdfPage}
                  dir={t.dir}
                  pageLabel={t.sectionLabel}
                  openSourceLabel={t.openOriginalUrl}
                  onJumpToPage={jumpToPage}
                />
              ) : (
                <PdfViewerPane
                  documentId={selectedDoc.id}
                  documentTitle={selectedDoc.title}
                  totalPages={selectedDoc.total_pages}
                  pdfPage={pdfPage}
                  dir={t.dir}
                  pageLabel={t.pageLabel}
                  onJumpToPage={jumpToPage}
                  labels={t.pdfViewer}
                />
              )}
            </div>

            {showReader && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize reader and workspace"
                data-active={activeResize === 'reader'}
                onPointerDown={(e) => startResize('reader', e)}
                onDoubleClick={() => setReaderRatio(DEFAULT_READER_RATIO)}
                className="fm-splitter hidden lg:flex w-3 shrink-0 items-center justify-center cursor-col-resize"
              >
                <div className="fm-splitter-pill" />
              </div>
            )}

            {/* Active Chat or Studio Tool Pane */}
            <section
              className={`relative ${
                mobilePane === 'studio' ? 'flex' : 'hidden'
              } lg:flex fm-workspace-pane flex-1 min-w-0 min-h-0 fm-island rounded-[22px] flex-col overflow-hidden`}
            >
              {activeTab === 'chat' && <AmbientStarfield variant="assistant" />}

              {/* Slim Contextual Workspace Header */}
             <div className="relative z-30 h-12 px-4 border-b border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  {activeTab !== 'chat' && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('chat')}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-[#B8BEC9] hover:text-white transition cursor-pointer shrink-0"
                      aria-label={t.tabChat}
                    >
                      <ArrowLeft className={`w-3.5 h-3.5 ${t.dir === 'rtl' ? 'rotate-180' : ''}`} />
                    </button>
                  )}
                  <div
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${activeToolMeta.chipClass}`}
                  >
                    <ActiveToolIcon className="w-3.5 h-3.5" />
                  </div>
                  <h2 className="text-[13px] font-semibold text-[#ECEEF2] truncate">
                    {activeToolMeta.label}
                  </h2>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {activeTab === 'chat' && messages.length > 0 && !isStreaming && (
                    <>
                      <ExportDropdown
                        messages={messages}
                        exportTitle={exportTitle}
                        exportBaseName={exportBaseName}
                        lang={lang}
                        variant="assistant"
                        modeLabel={exportModeLabel}
                      />

                      <button
                        type="button"
                        onClick={handleClearChat}
                        className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-[#8A91A0] hover:text-white transition cursor-pointer"
                        title={t.clearChatBtn}
                        aria-label={t.clearChatBtn}
                      >
                        <Eraser className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
                {activeTab === 'notes' ? (
                  <NotesTab
                    t={t}
                    lang={lang}
                    selectedDoc={selectedDoc}
                    currentPage={pdfPage}
                    searchScope={searchScope}
                    setSearchScope={setSearchScope}
                    notes={notes}
                    isSavingNote={isSavingNote}
                    onAddNote={handleAddNote}
                    onDeleteNote={handleDeleteNote}
                    onJumpToDocumentAndPage={jumpToDocumentAndPage}
                  />
                ) : activeTab === 'report' ? (
                  <ReportTab
                    t={t}
                    lang={lang}
                    selectedDoc={selectedDoc}
                    searchScope={searchScope}
                    setSearchScope={setSearchScope}
                    reportTopic={reportTopic}
                    setReportTopic={setReportTopic}
                    reportStyle={reportStyle}
                    setReportStyle={setReportStyle}
                    researchReport={researchReport}
                    setResearchReport={setResearchReport}
                    isGeneratingReport={isGeneratingReport}
                    findDocByTitle={findDocByTitle}
                    onGenerateReport={handleGenerateReport}
                    onJumpToDocumentAndPage={jumpToDocumentAndPage}
                  />
                ) : activeTab === 'compare' ? (
                  <CompareTab
                    t={t}
                    lang={lang}
                    selectedDoc={selectedDoc}
                    searchScope={searchScope}
                    setSearchScope={setSearchScope}
                    compareQuery={compareQuery}
                    setCompareQuery={setCompareQuery}
                    targetA={targetA}
                    setTargetA={setTargetA}
                    targetB={targetB}
                    setTargetB={setTargetB}
                    comparisonResult={comparisonResult}
                    isComparing={isComparing}
                    findDocByTitle={findDocByTitle}
                    onRunComparison={handleRunComparison}
                    onJumpToDocumentAndPage={jumpToDocumentAndPage}
                  />
                ) : activeTab === 'mindmap' ? (
                  <MindMapTab
                    t={t}
                    lang={lang}
                    selectedDoc={selectedDoc}
                    searchScope={searchScope}
                    mindMapTree={mindMapTree}
                    mindMapTopic={mindMapTopic}
                    setMindMapTopic={setMindMapTopic}
                    isGeneratingMindMap={isGeneratingMindMap}
                    findDocByTitle={findDocByTitle}
                    onGenerateMindMap={handleGenerateMindMap}
                    onJumpToDocumentAndPage={jumpToDocumentAndPage}
                  />
                ) : activeTab === 'search' ? (
                  <SearchTab
                    t={t}
                    lang={lang}
                    selectedDoc={selectedDoc}
                    searchScope={searchScope}
                    setSearchScope={setSearchScope}
                    keywordQuery={keywordQuery}
                    setKeywordQuery={setKeywordQuery}
                    lastSearchedTerm={lastSearchedTerm}
                    exactResults={exactResults}
                    isSearchingKeywords={isSearchingKeywords}
                    onRunExactSearch={handleRunExactSearch}
                    onClearSearch={() => {
                      setKeywordQuery('');
                      setExactResults([]);
                      setLastSearchedTerm('');
                    }}
                    onJumpToDocumentAndPage={jumpToDocumentAndPage}
                  />
                ) : activeTab === 'study' ? (
                  <StudyTab
                    t={t}
                    lang={lang}
                    selectedDoc={selectedDoc}
                    searchScope={searchScope}
                    studySubTab={studySubTab}
                    setStudySubTab={setStudySubTab}
                    studyTopic={studyTopic}
                    setStudyTopic={setStudyTopic}
                    isGeneratingStudyKit={isGeneratingStudyKit}
                    quizQuestions={quizQuestions}
                    selectedAnswers={selectedAnswers}
                    setSelectedAnswers={setSelectedAnswers}
                    flashcards={flashcards}
                    currentCardIndex={currentCardIndex}
                    setCurrentCardIndex={setCurrentCardIndex}
                    isCardFlipped={isCardFlipped}
                    setIsCardFlipped={setIsCardFlipped}
                    findDocByTitle={findDocByTitle}
                    onGenerateStudyKit={handleGenerateStudyKit}
                    onShuffleFlashcards={handleShuffleFlashcards}
                    onJumpToDocumentAndPage={jumpToDocumentAndPage}
                  />
                ) : activeTab === 'summary' ? (
                  <SummaryTab
                    t={t}
                    lang={lang}
                    selectedDoc={selectedDoc}
                    isGeneratingSummary={isGeneratingSummary}
                    findDocByTitle={findDocByTitle}
                    onRegenerateSummary={handleRegenerateSummary}
                    onJumpToPage={jumpToPage}
                    onJumpToDocumentAndPage={jumpToDocumentAndPage}
                  />
                ) : (
                  <ChatTab
                    t={t}
                    lang={lang}
                    selectedDoc={selectedDoc}
                    sessions={sessions}
                    activeSessionId={activeSessionId}
                    onSelectSession={handleSelectSession}
                    onCreateSession={handleCreateSession}
                    onRenameSession={handleRenameSession}
                    onDeleteSession={handleDeleteSession}
                    searchScope={searchScope}
                    setSearchScope={setSearchScope}
                    messages={messages}
                    inputQuestion={inputQuestion}
                    setInputQuestion={setInputQuestion}
                    isStreaming={isStreaming}
                    elapsedSeconds={elapsedSeconds}
                    copiedIndex={copiedIndex}
                    chatEndRef={chatEndRef}
                    findDocByTitle={findDocByTitle}
                    onCopyText={handleCopyText}
                    onRetryMessage={handleRetryMessage}
                    onStopStreaming={handleStopStreaming}
                    onSubmitQuestion={(q) => submitQuestion(q)}
                    onJumpToPage={jumpToPage}
                    onJumpToDocumentAndPage={jumpToDocumentAndPage}
                  />
                )}
              </div>
            </section>
          </main>
        ) : standaloneGeneralMode ? (
          <main className="flex-1 min-w-0 min-h-0 flex overflow-hidden">
            <section className="relative w-full min-h-0 fm-island rounded-[22px] flex flex-col overflow-hidden">
              <AmbientStarfield variant="general" />

             <div className="relative z-30 h-12 px-4 border-b border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center shrink-0">
                    <GeneralAiGlyph className="w-4 h-4" />
                  </div>
                  <h2 className="text-[13px] font-semibold text-[#ECEEF2] truncate">
                    {t.scopeGeneral}
                  </h2>
                </div>

                {messages.length > 0 && !isStreaming && (
                  <div className="flex items-center gap-1.5">
                    <ExportDropdown
                      messages={messages}
                      exportTitle={exportTitle}
                      exportBaseName={exportBaseName}
                      lang={lang}
                      variant="general"
                      modeLabel={exportModeLabel}
                    />
                    <button
                      type="button"
                      onClick={handleClearChat}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-[#8A91A0] hover:text-white transition cursor-pointer"
                      title={t.clearChatBtn}
                      aria-label={t.clearChatBtn}
                    >
                      <Eraser className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
                <ChatTab
                  t={t}
                  lang={lang}
                  selectedDoc={null}
                  sessions={sessions}
                  activeSessionId={activeSessionId}
                  onSelectSession={handleSelectSession}
                  onCreateSession={handleCreateSession}
                  onRenameSession={handleRenameSession}
                  onDeleteSession={handleDeleteSession}
                  searchScope={searchScope}
                  setSearchScope={setSearchScope}
                  messages={messages}
                  inputQuestion={inputQuestion}
                  setInputQuestion={setInputQuestion}
                  isStreaming={isStreaming}
                  elapsedSeconds={elapsedSeconds}
                  copiedIndex={copiedIndex}
                  chatEndRef={chatEndRef}
                  findDocByTitle={findDocByTitle}
                  onCopyText={handleCopyText}
                  onRetryMessage={handleRetryMessage}
                  onStopStreaming={handleStopStreaming}
                  onSubmitQuestion={(q) => submitQuestion(q)}
                  onJumpToPage={jumpToPage}
                  onJumpToDocumentAndPage={jumpToDocumentAndPage}
                />
              </div>
            </section>
          </main>
        ) : (
          <main className="flex-1 min-w-0 min-h-0 flex overflow-hidden fm-island rounded-[22px]">
            <WelcomeScreen
              t={t}
              isUploading={isUploading}
              isIngestingUrl={isIngestingUrl}
              fileInputRef={fileInputRef}
              onUploadFile={uploadPdfFile}
              onIngestUrl={ingestWebUrl}
              onCancelUpload={handleCancelUploadOrIndexing}
              onOpenStandaloneGeneralAI={openStandaloneGeneralAI}
            />
          </main>
        )}

        {/* Right Island: Studio Bento Panel (document mode only) */}
        {showDesktopStudio && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize studio panel"
              data-active={activeResize === 'studio'}
              onPointerDown={(e) => startResize('studio', e)}
              onDoubleClick={() => setStudioWidth(DEFAULT_STUDIO_WIDTH)}
              className="fm-splitter hidden lg:flex w-3 shrink-0 items-center justify-center cursor-col-resize"
            >
              <div className="fm-splitter-pill" />
            </div>
            <aside
              className="hidden lg:flex shrink-0 fm-island rounded-[22px] overflow-hidden flex-col"
              style={{ width: `${studioWidth}px` }}
            >
              {renderStudioBody(false)}
            </aside>
          </>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceApp />
    </AuthProvider>
  );
}