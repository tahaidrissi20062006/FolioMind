import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Bot,
  Download,
  Eraser,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  Menu,
  MessageSquare,
  Network,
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
import {
  buildFullChatMarkdown,
  downloadMarkdownFile,
  exportAsDocx,
  exportAsPdf,
} from './utils/exportUtils';

function WorkspaceApp() {
  const { user, isLoading, logout } = useAuth();

  const [lang, setLang] = useState<LangCode>(() => {
    const saved = localStorage.getItem('foliomind_lang');
    return saved === 'en' || saved === 'fr' || saved === 'ar' ? saved : 'en';
  });
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    localStorage.setItem('foliomind_lang', lang);
  }, [lang]);

  // Mobile & Tablet Responsive Layout State
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'studio' | 'reader'>('studio');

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
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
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

    const timer = setInterval(async () => {
      try {
        const res = await apiFetch(`/api/documents/${selectedDoc.id}/status`);
        const job: JobStatus = await res.json();
        setBackgroundJob(job);

        if (job.status === 'ready') {
          clearInterval(timer);
          const docRes = await apiFetch(`/api/documents/${selectedDoc.id}`);
          if (docRes.ok) {
            const refreshed: DocumentItem = await docRes.json();
            setSelectedDoc(refreshed);
          }
        } else if (job.status === 'error' || job.status === 'cancelled') {
          clearInterval(timer);
        }
      } catch {
        clearInterval(timer);
      }
    }, 1500);

    return () => clearInterval(timer);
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

  const fetchDocuments = async () => {
    try {
      const res = await apiFetch('/api/documents');
      if (!res.ok) return;
      const data: DocumentItem[] = await res.json();
      setDocuments(data);
      if (data.length > 0 && !selectedDoc && !standaloneGeneralMode) {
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

  const selectDocument = async (docId: string) => {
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
    setSelectedDoc(null);
    setStandaloneGeneralMode(true);
    setIsMobileSidebarOpen(false);
    setSearchScope('general');
    setActiveTab('chat');
    setMessages([]);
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
    }
  };

  const jumpToDocumentAndPage = async (docId: string | undefined, page: number) => {
    if (!docId || docId === selectedDoc?.id) {
      jumpToPage(page);
      return;
    }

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
        const errData = await res.json();
        throw new Error(errData.detail || 'Failed to generate study kit');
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
        const errData = await res.json();
        throw new Error(errData.detail || 'Failed to generate mind map');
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
        const errData = await res.json();
        throw new Error(errData.detail || 'Failed to run comparison');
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
        const errData = await res.json();
        throw new Error(errData.detail || 'Failed to generate research report');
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
        const errData = await res.json();
        throw new Error(errData.detail || 'Upload failed');
      }

      const newDoc: DocumentItem = await res.json();
      if (selectedFolderId !== 'all') {
        await handleAssignDocumentFolder(newDoc.id, selectedFolderId);
        newDoc.folder_id = selectedFolderId;
      }
      await fetchDocuments();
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
        const errData = await res.json();
        throw new Error(errData.detail || 'Failed to index URL');
      }

      const newDoc: DocumentItem = await res.json();
      if (selectedFolderId !== 'all') {
        await handleAssignDocumentFolder(newDoc.id, selectedFolderId);
        newDoc.folder_id = selectedFolderId;
      }
      await fetchDocuments();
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

  const handleStopStreaming = () => {
    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
      chatAbortRef.current = null;
      setIsStreaming(false);
    }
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

      if (!response.body) throw new Error('No stream response from server.');

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payload = JSON.parse(line.slice(6));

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
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        updateLastMessage((m) => ({ ...m, text: m.text || '⏹ Stopped.' }));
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#06070C] flex items-center justify-center text-cyan-300">
        <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen lang={lang} setLang={setLang} />;
  }

  const sidebarProps = {
    t,
    lang,
    setLang,
    user,
    onLogout: logout,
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
  };

  return (
    <div
      dir={t.dir}
      className="relative flex flex-col lg:flex-row h-screen bg-[#06070C] text-slate-100 overflow-hidden font-sans selection:bg-violet-500/30 selection:text-violet-200"
    >
      {/* Ambient Aurora Background Lighting */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -start-32 w-96 h-96 rounded-full bg-violet-600/15 blur-[120px]" />
        <div className="absolute top-1/3 end-1/4 w-[28rem] h-[28rem] rounded-full bg-cyan-500/10 blur-[140px]" />
        <div className="absolute -bottom-32 start-1/3 w-96 h-96 rounded-full bg-fuchsia-600/10 blur-[130px]" />
      </div>

      {/* Mobile & Tablet Top Header Bar */}
      <header className="lg:hidden relative z-20 h-12 px-3 border-b border-white/[0.08] bg-[#0B0D15]/95 backdrop-blur-xl flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setIsMobileSidebarOpen(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4 text-violet-300" />
          <span>{t.mobileLibraryBtn}</span>
          {documents.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-violet-500/25 text-violet-200 text-[10px]">
              {documents.length}
            </span>
          )}
        </button>

        <div className="min-w-0 flex-1 text-center">
          <span className="text-xs font-bold text-white truncate block" dir="auto">
            {selectedDoc
              ? selectedDoc.title
              : standaloneGeneralMode
                ? t.scopeGeneral
                : 'FolioMind AI'}
          </span>
        </div>

        {selectedDoc ? (
          <div className="flex items-center gap-1 bg-black/50 p-0.5 rounded-xl border border-white/[0.08] shrink-0">
            <button
              type="button"
              onClick={() => setMobilePane('studio')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                mobilePane === 'studio'
                  ? 'bg-violet-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{t.mobileStudioBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('reader')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                mobilePane === 'reader'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              <span>{t.mobileReaderBtn}</span>
            </button>
          </div>
        ) : (
          <div className="w-12 shrink-0" />
        )}
      </header>

      {/* Desktop Fixed Sidebar */}
      <div className="hidden lg:flex h-full shrink-0">
        <Sidebar {...sidebarProps} />
      </div>

      {/* Mobile Slide-Over Drawer Sidebar */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <div className="relative z-10 flex h-full max-w-[88vw] shadow-2xl">
            <Sidebar {...sidebarProps} />
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(false)}
              className="absolute top-3 end-3 z-20 p-1.5 rounded-xl bg-black/60 hover:bg-black/80 border border-white/15 text-slate-200 cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {selectedDoc ? (
        <main className="relative z-10 flex-1 min-h-0 flex p-2 sm:p-3 gap-3 overflow-hidden">
          {/* Document Reader Pane (50% on Desktop, Switchable Full-Width on Mobile) */}
          <div
            className={`${
              mobilePane === 'reader' ? 'flex' : 'hidden'
            } lg:flex flex-1 lg:w-1/2 min-h-0 [&>*]:w-full [&>*]:flex-1`}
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
              />
            )}
          </div>

          {/* AI Research Studio Pane (50% on Desktop, Switchable Full-Width on Mobile) */}
          <section
            className={`${
              mobilePane === 'studio' ? 'flex' : 'hidden'
            } lg:flex w-full lg:w-1/2 min-h-0 rounded-2xl border border-white/[0.08] bg-[#0B0D15]/80 backdrop-blur-xl flex-col overflow-hidden shadow-2xl`}
          >
            <div className="h-14 px-2.5 border-b border-white/[0.07] flex items-center justify-between gap-1.5 bg-white/[0.02]">
              <div className="flex items-center gap-0.5 bg-black/40 p-1 rounded-xl border border-white/[0.06] overflow-x-auto">
                <button
                  onClick={() => setActiveTab('chat')}
                  className={`px-1.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all shrink-0 cursor-pointer ${
                    activeTab === 'chat'
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/25'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{t.tabChat}</span>
                </button>
                <button
                  onClick={() => setActiveTab('summary')}
                  className={`px-1.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all shrink-0 cursor-pointer ${
                    activeTab === 'summary'
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/25'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{t.tabSummary}</span>
                </button>
                <button
                  onClick={() => setActiveTab('mindmap')}
                  className={`px-1.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all shrink-0 cursor-pointer ${
                    activeTab === 'mindmap'
                      ? 'bg-gradient-to-r from-fuchsia-600 to-violet-600 text-white shadow-md shadow-fuchsia-600/25'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Network className="w-3.5 h-3.5" />
                  <span>{t.tabMindMap}</span>
                </button>
                <button
                  onClick={() => setActiveTab('compare')}
                  className={`px-1.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all shrink-0 cursor-pointer ${
                    activeTab === 'compare'
                      ? 'bg-gradient-to-r from-amber-500 to-violet-600 text-white shadow-md shadow-amber-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>{t.tabCompare}</span>
                </button>
                <button
                  onClick={() => setActiveTab('report')}
                  className={`px-1.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all shrink-0 cursor-pointer ${
                    activeTab === 'report'
                      ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>{t.tabReport}</span>
                </button>
                <button
                  onClick={() => setActiveTab('notes')}
                  className={`px-1.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all shrink-0 cursor-pointer ${
                    activeTab === 'notes'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-slate-950 font-bold shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{t.tabNotes}</span>
                </button>
                <button
                  onClick={() => setActiveTab('study')}
                  className={`px-1.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all shrink-0 cursor-pointer ${
                    activeTab === 'study'
                      ? 'bg-gradient-to-r from-emerald-600 to-cyan-600 text-white shadow-md shadow-emerald-600/25'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{t.tabStudy}</span>
                </button>
                <button
                  onClick={() => setActiveTab('search')}
                  className={`px-1.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all shrink-0 cursor-pointer ${
                    activeTab === 'search'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold shadow-md shadow-amber-500/25'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{t.tabSearch}</span>
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && activeTab === 'chat' && !isStreaming && (
                  <>
                    <button
                      onClick={() => {
                        const cleanName = selectedDoc.title.replace(/\.pdf$/i, '');
                        downloadMarkdownFile(
                          `${cleanName}-chat.md`,
                          `# ${selectedDoc.title}\n\n---\n\n` + buildFullChatMarkdown(messages)
                        );
                      }}
                      className="hidden sm:inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-white px-2 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 transition cursor-pointer"
                      title="Export conversation (.md)"
                    >
                      <Download className="w-3 h-3" />
                      <span>.md</span>
                    </button>
                    <button
                      onClick={() => {
                        const cleanName = selectedDoc.title.replace(/\.pdf$/i, '');
                        exportAsDocx(
                          selectedDoc.title,
                          buildFullChatMarkdown(messages),
                          `${cleanName}-chat.docx`,
                          lang
                        );
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:text-white px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 transition cursor-pointer"
                      title="Export conversation as Word (.docx)"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Word</span>
                    </button>
                    <button
                      onClick={() =>
                        exportAsPdf(selectedDoc.title, buildFullChatMarkdown(messages), lang)
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-violet-300 hover:text-white px-2 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 transition cursor-pointer"
                      title="Export conversation as PDF"
                    >
                      <FileText className="w-3 h-3" />
                      <span>PDF</span>
                    </button>
                    <button
                      onClick={handleClearChat}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] transition cursor-pointer"
                      title={t.clearChatBtn}
                    >
                      <Eraser className="w-3 h-3" />
                    </button>
                  </>
                )}

                {backgroundJob?.status === 'indexing' && (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 px-2.5 py-1 rounded-full">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>{backgroundJob.percent}%</span>
                  </span>
                )}
              </div>
            </div>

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
          </section>
        </main>
      ) : standaloneGeneralMode ? (
        <main className="relative z-10 flex-1 min-h-0 flex p-2 sm:p-3 overflow-hidden">
          <section className="max-w-4xl w-full mx-auto min-h-0 rounded-2xl border border-emerald-500/25 bg-[#0B0D15]/85 backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl">
            <div className="h-14 px-4 border-b border-white/[0.07] flex items-center justify-between bg-white/[0.02]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">{t.scopeGeneral}</h2>
                  <p className="text-[11px] text-slate-400">
                    {lang === 'ar'
                      ? 'مساعد ذكي حر لجميع الأسئلة خارج الكتب'
                      : 'Unrestricted General AI Assistant'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {messages.length > 0 && !isStreaming && (
                  <>
                    <button
                      onClick={() =>
                        exportAsDocx(
                          'FolioMind General AI',
                          buildFullChatMarkdown(messages),
                          'FolioMind-Chat.docx',
                          lang
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:text-white px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 transition cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Word</span>
                    </button>
                    <button
                      onClick={() =>
                        exportAsPdf(
                          'FolioMind General AI',
                          buildFullChatMarkdown(messages),
                          lang
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-violet-300 hover:text-white px-2 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 transition cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>PDF</span>
                    </button>
                    <button
                      onClick={handleClearChat}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] transition cursor-pointer"
                    >
                      <Eraser className="w-3 h-3" />
                    </button>
                  </>
                )}
              </div>
            </div>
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
          </section>
        </main>
      ) : (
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
      )}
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