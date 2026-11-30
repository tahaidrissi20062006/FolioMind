import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  UploadCloud,
  Send,
  Trash2,
  BookOpen,
  MessageSquare,
  Sparkles,
  Loader2,
  Plus,
  Globe,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Layers,
  Compass,
  Square,
  X,
  RotateCcw,
  Eraser,
  Code2,
  Lightbulb,
  HelpCircle,
  ListChecks,
  Download,
  Library,
  GraduationCap,
  Award,
  Shuffle,
  Eye,
  Search,
} from 'lucide-react';

const API_BASE = 'http://localhost:8000';

type LangCode = 'en' | 'fr' | 'ar';
type SearchScope = 'single' | 'all';

const TRANSLATIONS: Record<
  LangCode,
  {
    dir: 'ltr' | 'rtl';
    badge: string;
    subtitle: string;
    uploadBtn: string;
    uploadingBtn: string;
    stopBtn: string;
    clearChatBtn: string;
    retryBtn: string;
    libraryTitle: string;
    emptyLibrary: string;
    pages: string;
    deleteConfirm: string;
    pageLabel: string;
    tabChat: string;
    tabSummary: string;
    tabStudy: string;
    tabSearch: string;
    noSummary: string;
    emptyChatTitle: string;
    emptyChatDesc: string;
    scopeSingle: string;
    scopeAll: string;
    suggestedPrompts: string[];
    quickActions: { label: string; prompt: string }[];
    searchingState: string;
    followUpLabel: string;
    sourceRef: string;
    inputPlaceholder: string;
    inputPlaceholderAll: string;
    welcomeTitle: string;
    welcomeHighlight: string;
    welcomeDesc: string;
    dropzoneTitle: string;
    dropzoneSub: string;
    features: string[];
    jumpTooltip: string;
    copyTooltip: string;
  }
> = {
  en: {
    dir: 'ltr',
    badge: 'HYBRID VECTOR + RRF ENGINE',
    subtitle: 'AI Research Studio',
    uploadBtn: 'New Document',
    uploadingBtn: 'Extracting Text...',
    stopBtn: 'Stop',
    clearChatBtn: 'Clear Chat',
    retryBtn: 'Retry',
    libraryTitle: 'Knowledge Vault',
    emptyLibrary: 'No documents indexed yet',
    pages: 'pages',
    deleteConfirm: 'Delete this document and its vector embeddings permanently?',
    pageLabel: 'Page',
    tabChat: 'Assistant',
    tabSummary: 'Brief',
    tabStudy: 'Quiz',
    tabSearch: 'Find',
    noSummary: 'No executive summary available for this document.',
    emptyChatTitle: 'Interrogate Your Knowledge Vault',
    emptyChatDesc:
      'Switch between the current document or your entire vault to synthesize and compare across all books.',
    scopeSingle: 'Current Doc',
    scopeAll: 'All Vault',
    suggestedPrompts: [
      'Summarize the core thesis and methodology',
      'List the main chapters with page numbers',
      'Compare key concepts across all documents in my vault',
    ],
    quickActions: [
      { label: 'Summarize', prompt: 'Provide a clear, structured summary of the key points with page citations.' },
      { label: 'Explain Simply', prompt: 'Explain the main concepts in simple, intuitive terms.' },
      { label: 'Key Concepts', prompt: 'Extract and define the most important concepts and terminology with page numbers.' },
      { label: 'Quiz Me', prompt: 'Create a 5-question interactive quiz to test my understanding, with answers at the bottom.' },
    ],
    searchingState: 'Retrieving context & synthesizing...',
    followUpLabel: 'Suggested follow-ups',
    sourceRef: 'p.',
    inputPlaceholder: 'Ask about this document, request a summary, or quiz...',
    inputPlaceholderAll: 'Search & compare across all books in your Knowledge Vault...',
    welcomeTitle: 'Transform massive documents into',
    welcomeHighlight: 'verifiable intelligence.',
    welcomeDesc:
      'Upload PDF books, research papers, or encyclopedias up to thousands of pages. FolioMind opens them in seconds and grounds every answer with one-click page citations.',
    dropzoneTitle: 'Drop your PDF here, or click to browse',
    dropzoneSub: 'Instant loading for 30 to 5,000+ page PDFs in English, French & Arabic',
    features: ['Instant Sub-2s Opening', 'Cross-Book Vault RAG', 'Word / PDF & Quiz Studio'],
    jumpTooltip: 'Jump to page',
    copyTooltip: 'Copy response',
  },
  fr: {
    dir: 'ltr',
    badge: 'MOTEUR HYBRIDE VECTEUR + RRF',
    subtitle: 'Studio de Recherche IA',
    uploadBtn: 'Nouveau Document',
    uploadingBtn: 'Extraction...',
    stopBtn: 'Arrêter',
    clearChatBtn: 'Effacer',
    retryBtn: 'Réessayer',
    libraryTitle: 'Bibliothèque',
    emptyLibrary: 'Aucun document indexé',
    pages: 'pages',
    deleteConfirm: 'Supprimer définitivement ce document et ses index vectoriels ?',
    pageLabel: 'Page',
    tabChat: 'Assistant',
    tabSummary: 'Synthèse',
    tabStudy: 'Quiz',
    tabSearch: 'Recherche',
    noSummary: 'Aucune synthèse disponible pour ce document.',
    emptyChatTitle: 'Interrogez votre bibliothèque',
    emptyChatDesc:
      'Basculez entre le document actuel et toute votre bibliothèque pour comparer et synthétiser vos ouvrages.',
    scopeSingle: 'Ce document',
    scopeAll: 'Tout le coffre',
    suggestedPrompts: [
      'Résume la thèse centrale et la méthodologie',
      'Liste les chapitres principaux avec leurs pages',
      'Compare les idées clés entre tous les livres de la bibliothèque',
    ],
    quickActions: [
      { label: 'Résumer', prompt: 'Fais un résumé clair et structuré des points essentiels avec citations.' },
      { label: 'Expliquer simplement', prompt: 'Explique les concepts principaux de façon simple et pédagogique.' },
      { label: 'Concepts clés', prompt: 'Extrais et définis les notions et termes clés avec leurs numéros de pages.' },
      { label: 'Quiz', prompt: 'Prépare un quiz interactif de 5 questions avec les réponses à la fin.' },
    ],
    searchingState: 'Extraction et synthèse en cours...',
    followUpLabel: 'Questions suggérées',
    sourceRef: 'p.',
    inputPlaceholder: 'Posez une question sur ce document, demandez un résumé ou un quiz...',
    inputPlaceholderAll: 'Recherchez et comparez à travers tous vos livres...',
    welcomeTitle: 'Transformez vos documents massifs en',
    welcomeHighlight: 'intelligence vérifiable.',
    welcomeDesc:
      'Importez des livres ou encyclopédies PDF jusqu’à 5 000 pages. FolioMind les ouvre en quelques secondes avec des citations interactives.',
    dropzoneTitle: 'Glissez votre PDF ici, ou cliquez pour parcourir',
    dropzoneSub: 'Ouverture instantanée (30 à 5 000+ pages) en Français, Anglais et Arabe',
    features: ['Ouverture Instantanée', 'Recherche Multi-Livres', 'Export Word / PDF & Quiz'],
    jumpTooltip: 'Aller à la page',
    copyTooltip: 'Copier la réponse',
  },
  ar: {
    dir: 'rtl',
    badge: 'محرك البحث الهجين VECTOR + RRF',
    subtitle: 'استوديو البحث الذكي',
    uploadBtn: 'مستند جديد',
    uploadingBtn: 'جاري استخراج النصوص...',
    stopBtn: 'إيقاف',
    clearChatBtn: 'مسح المحادثة',
    retryBtn: 'إعادة المحاولة',
    libraryTitle: 'خزنة المعرفة',
    emptyLibrary: 'لا توجد مستندات مفهرسة بعد',
    pages: 'صفحة',
    deleteConfirm: 'هل تريد حذف هذا المستند وفهارسه المتجهة نهائياً؟',
    pageLabel: 'صفحة',
    tabChat: 'المساعد',
    tabSummary: 'الملخص',
    tabStudy: 'الاختبار',
    tabSearch: 'البحث',
    noSummary: 'لا يتوفر ملخص تنفيذي لهذا المستند.',
    emptyChatTitle: 'حاور خزنة معرفتك بدقة أكاديمية',
    emptyChatDesc:
      'بدّل بين البحث في المستند الحالي أو عبر جميع الكتب في الخزنة للمقارنة والاستنباط مع توثيق الصفحات.',
    scopeSingle: 'المستند الحالي',
    scopeAll: 'كل الخزنة',
    suggestedPrompts: [
      'لخّص الفكرة المحورية ومنهجية الكتاب',
      'استخرج فهرس الأبواب الرئيسية مع أرقام الصفحات',
      'قارن بين أبرز المواضيع الواردة في جميع كتب الخزنة',
    ],
    quickActions: [
      { label: 'تلخيص شامل', prompt: 'قدّم ملخصاً منظماً وواضحاً لأهم الأفكار مع أرقام الصفحات.' },
      { label: 'شرح مبسط', prompt: 'اشرح المفاهيم الرئيسية بأسلوب مبسط وواضح مع أمثلة.' },
      { label: 'المفاهيم الأساسية', prompt: 'استخرج أهم المصطلحات والمفاهيم وعرّفها مع التوثيق.' },
      { label: 'اختبر فهمي', prompt: 'أنشئ اختباراً تفاعلياً من 5 أسئلة مع وضع الإجابات في الأسفل.' },
    ],
    searchingState: 'جاري البحث وصياغة الإجابة...',
    followUpLabel: 'أسئلة متابعة مقترحة',
    sourceRef: 'ص',
    inputPlaceholder: 'اسأل في المستند الحالي، اطلب شرحاً، أو اختباراً...',
    inputPlaceholderAll: 'ابحث وقارن عبر جميع الكتب والمجلدات في خزنة المعرفة...',
    welcomeTitle: 'حوّل الكتب والموسوعات الضخمة إلى',
    welcomeHighlight: 'معرفة موثّقة بدقة.',
    welcomeDesc:
      'ارفع الكتب والأبحاث حتى 5000 صفحة بصيغة PDF؛ يفتحها FolioMind في ثوانٍ معدودة ويُوثّق كل إجابة بزر ينقلك للصفحة فوراً.',
    dropzoneTitle: 'اسحب ملف PDF وأفلته هنا، أو انقر للاختيار',
    dropzoneSub: 'فتح فوري للملفات من 30 إلى 5000+ صفحة بالعربية والفرنسية والإنجليزية',
    features: ['فتح فوري في ثوانٍ', 'بحث شامل وحرفي سريع', 'تصدير Word و PDF واختبارات'],
    jumpTooltip: 'الانتقال إلى الصفحة',
    copyTooltip: 'نسخ الإجابة',
  },
};

interface JobStatus {
  status: 'indexing' | 'ready' | 'cancelled' | 'error';
  percent: number;
  step: string;
}

interface DocumentItem {
  id: string;
  title: string;
  total_pages: number;
  summary?: string;
  created_at: string;
  job?: JobStatus;
}

interface SourceCitation {
  document_id?: string;
  document_title?: string;
  page_number: number;
  snippet: string;
  score: number;
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  sources?: SourceCitation[];
  followups?: string[];
  modelUsed?: string;
  responseTime?: string;
  isError?: boolean;
}

interface QuizItem {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  page_number: number;
  document_title?: string;
}

interface FlashcardItem {
  front: string;
  back: string;
  page_number: number;
  document_title?: string;
}

interface ExactSearchResult {
  document_id: string;
  document_title: string;
  page_number: number;
  match_count: number;
  snippet: string;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div dir="ltr" className="my-3 rounded-xl overflow-hidden border border-white/[0.1] bg-[#07090F]">
      <div className="px-3.5 py-1.5 bg-white/[0.04] border-b border-white/[0.07] flex items-center justify-between text-[11px] text-slate-400">
        <span className="font-mono uppercase tracking-wider text-cyan-300">
          {language || 'code'}
        </span>
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1 hover:text-white transition cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function App() {
  const [lang, setLang] = useState<LangCode>(() => {
    const saved = localStorage.getItem('foliomind_lang');
    return saved === 'en' || saved === 'fr' || saved === 'ar' ? saved : 'en';
  });
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    localStorage.setItem('foliomind_lang', lang);
  }, [lang]);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [activeTab, setActiveTab] = useState<'chat' | 'summary' | 'study' | 'search'>('chat');
  const [searchScope, setSearchScope] = useState<SearchScope>('single');
  const [pdfPage, setPdfPage] = useState<number>(1);

  const [isUploading, setIsUploading] = useState(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [backgroundJob, setBackgroundJob] = useState<JobStatus | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuestion, setInputQuestion] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Interactive Quiz & Flashcards State
  const [studySubTab, setStudySubTab] = useState<'quiz' | 'flashcards'>('quiz');
  const [studyTopic, setStudyTopic] = useState('');
  const [isGeneratingStudyKit, setIsGeneratingStudyKit] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizItem[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  // Exact Keyword & Phrase Finder State
  const [keywordQuery, setKeywordQuery] = useState('');
  const [lastSearchedTerm, setLastSearchedTerm] = useState('');
  const [exactResults, setExactResults] = useState<ExactSearchResult[]>([]);
  const [isSearchingKeywords, setIsSearchingKeywords] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetchDocuments();
  }, []);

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
        const res = await fetch(`${API_BASE}/api/documents/${selectedDoc.id}/status`);
        const job: JobStatus = await res.json();
        setBackgroundJob(job);

        if (job.status === 'ready') {
          clearInterval(timer);
          const docRes = await fetch(`${API_BASE}/api/documents/${selectedDoc.id}`);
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

  const fetchDocuments = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/documents`);
      const data: DocumentItem[] = await res.json();
      setDocuments(data);
      if (data.length > 0 && !selectedDoc) {
        selectDocument(data[0].id);
      }
    } catch (err) {
      console.error('Error fetching documents:', err);
    }
  };

  const selectDocument = async (docId: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/documents/${docId}`);
      if (!res.ok) return;
      const fullDoc: DocumentItem = await res.json();
      setSelectedDoc(fullDoc);
      setBackgroundJob(fullDoc.job || { status: 'ready', percent: 100, step: 'Indexed' });
      setPdfPage(1);
      setQuizQuestions([]);
      setSelectedAnswers({});
      setFlashcards([]);
      setCurrentCardIndex(0);
      setIsCardFlipped(false);
      setExactResults([]);
      setLastSearchedTerm('');

      const msgRes = await fetch(`${API_BASE}/api/documents/${docId}/messages`);
      if (msgRes.ok) {
        const savedMessages: ChatMessage[] = await msgRes.json();
        setMessages(savedMessages);
      } else {
        setMessages([]);
      }
    } catch (err) {
      console.error('Error loading document details:', err);
    }
  };

  const findDocByTitle = (rawTitle: string): DocumentItem | undefined => {
    const clean = rawTitle.replace(/\.pdf$/i, '').trim().toLowerCase();
    return documents.find((d) => {
      const candidate = d.title.replace(/\.pdf$/i, '').trim().toLowerCase();
      return candidate === clean || candidate.includes(clean) || clean.includes(candidate);
    });
  };

  const jumpToDocumentAndPage = async (docId: string | undefined, page: number) => {
    if (!docId || docId === selectedDoc?.id) {
      jumpToPage(page);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/documents/${docId}`);
      if (!res.ok) return;
      const fullDoc: DocumentItem = await res.json();
      setSelectedDoc(fullDoc);
      setBackgroundJob(fullDoc.job || { status: 'ready', percent: 100, step: 'Indexed' });
      const validPage = Math.max(1, Math.min(page, fullDoc.total_pages));
      setPdfPage(validPage);
    } catch (err) {
      console.error('Cross-document jump error:', err);
    }
  };

  const handleClearChat = async () => {
    if (!selectedDoc || isStreaming) return;
    setMessages([]);
    try {
      await fetch(`${API_BASE}/api/documents/${selectedDoc.id}/messages`, {
        method: 'DELETE',
      });
    } catch (err) {
      console.error('Clear chat error:', err);
    }
  };

  const handleRegenerateSummary = async () => {
    if (!selectedDoc || isGeneratingSummary) return;
    setIsGeneratingSummary(true);
    try {
      const res = await fetch(`${API_BASE}/api/documents/${selectedDoc.id}/summary`, {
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
      const res = await fetch(`${API_BASE}/api/documents/${selectedDoc.id}/study-kit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: lang,
          scope: searchScope,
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
    } catch (err: any) {
      alert(err.message || 'Error generating quiz and flashcards.');
    } finally {
      setIsGeneratingStudyKit(false);
    }
  };

  const handleRunExactSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedDoc || !keywordQuery.trim() || isSearchingKeywords) return;

    const q = keywordQuery.trim();
    setIsSearchingKeywords(true);
    try {
      const res = await fetch(`${API_BASE}/api/documents/${selectedDoc.id}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          scope: searchScope,
        }),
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

  const highlightSearchTerm = (snippet: string, term: string) => {
    if (!term.trim()) return snippet;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = snippet.split(new RegExp(`(${escaped})`, 'gi'));
    return parts.map((part, idx) =>
      part.toLowerCase() === term.toLowerCase() ? (
        <mark
          key={idx}
          className="bg-amber-400/30 text-amber-200 font-bold px-1 rounded border border-amber-400/40"
        >
          {part}
        </mark>
      ) : (
        <span key={idx}>{part}</span>
      )
    );
  };

  const handleShuffleFlashcards = () => {
    if (flashcards.length <= 1) return;
    const shuffled = [...flashcards].sort(() => Math.random() - 0.5);
    setFlashcards(shuffled);
    setCurrentCardIndex(0);
    setIsCardFlipped(false);
  };

  const buildStudyKitMarkdown = () => {
    const title = selectedDoc?.title || 'FolioMind Study Kit';
    let md = `# ${title} — ${lang === 'ar' ? 'الاختبار والبطاقات التعليمية' : 'Quiz & Flashcards'}\n\n`;

    if (quizQuestions.length > 0) {
      md += `## ${lang === 'ar' ? 'أولاً: الاختبار التفاعلي' : '1. Interactive Quiz'}\n\n`;
      quizQuestions.forEach((q, idx) => {
        md += `**${idx + 1}. ${q.question}**\n`;
        q.options.forEach((opt, oIdx) => {
          const mark = oIdx === q.correct_index ? '✅' : '▫️';
          md += `- ${mark} ${opt}\n`;
        });
        md += `> ${lang === 'ar' ? 'التعليل' : 'Explanation'}: ${q.explanation} (${t.sourceRef} ${q.page_number})\n\n`;
      });
    }

    if (flashcards.length > 0) {
      md += `---\n\n## ${lang === 'ar' ? 'ثانياً: البطاقات التعليمية' : '2. Flashcards'}\n\n`;
      flashcards.forEach((c, idx) => {
        md += `### ${idx + 1}. ${c.front}\n${c.back} (${t.sourceRef} ${c.page_number})\n\n`;
      });
    }
    return md;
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
      const res = await fetch(`${API_BASE}/api/documents/upload`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Upload failed');
      }

      const newDoc: DocumentItem = await res.json();
      await fetchDocuments();
      setSelectedDoc(newDoc);
      setBackgroundJob(newDoc.job || { status: 'indexing', percent: 15, step: 'Vectorizing...' });
      setPdfPage(1);
      setMessages([]);
      setQuizQuestions([]);
      setFlashcards([]);
      setExactResults([]);
      setActiveTab('chat');
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        alert(err.message || 'An error occurred while uploading the document.');
      }
    } finally {
      setIsUploading(false);
      uploadAbortRef.current = null;
      if (fileInputRef.current) fileInputRef.current.value = '';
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
        await fetch(`${API_BASE}/api/documents/${docIdToCancel}/cancel`, {
          method: 'POST',
        });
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

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadPdfFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadPdfFile(file);
  };

  const handleDeleteDocument = async (docId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(t.deleteConfirm)) return;

    try {
      await fetch(`${API_BASE}/api/documents/${docId}`, { method: 'DELETE' });
      const updated = documents.filter((d) => d.id !== docId);
      setDocuments(updated);
      if (selectedDoc?.id === docId) {
        setBackgroundJob(null);
        if (updated.length > 0) {
          selectDocument(updated[0].id);
        } else {
          setSelectedDoc(null);
          setMessages([]);
        }
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const jumpToPage = (page: number) => {
    if (!selectedDoc) return;
    const validPage = Math.max(1, Math.min(page, selectedDoc.total_pages));
    setPdfPage(validPage);
  };

  const handleCopyText = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const downloadMarkdownFile = (filename: string, content: string) => {
    const blob = new Blob(['\uFEFF' + content], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportAsDocx = async (title: string, content: string, filename: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/export/docx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, filename }),
      });
      if (!res.ok) {
        throw new Error('DOCX export failed');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename.endsWith('.docx') ? filename : `${filename}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('DOCX export error:', err);
      alert(lang === 'ar' ? 'تعذّر تصدير ملف Word.' : 'Failed to export Word (.docx) file.');
    }
  };

  const buildFullChatMarkdown = () => {
    if (!selectedDoc) return '';
    return messages
      .map((m) =>
        m.role === 'user'
          ? `### 👤 السؤال / Question\n${m.text}`
          : `### 🤖 FolioMind AI\n${m.text}`
      )
      .join('\n\n---\n\n');
  };

  const handleExportChat = () => {
    if (!selectedDoc || messages.length === 0) return;
    const header = `# ${selectedDoc.title}\n\n---\n\n`;
    const cleanName = selectedDoc.title.replace(/\.pdf$/i, '');
    downloadMarkdownFile(`${cleanName}-chat.md`, header + buildFullChatMarkdown());
  };

  const exportAsPdf = (title: string, markdownContent: string) => {
    const isArabic = /[\u0600-\u06FF]/.test(markdownContent);
    const escapeHtml = (str: string) =>
      str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const htmlBody = escapeHtml(markdownContent)
      .replace(/^### (.*)$/gm, '<h3>$1</h3>')
      .replace(/^## (.*)$/gm, '<h2>$1</h2>')
      .replace(/^# (.*)$/gm, '<h1>$1</h1>')
      .replace(/^---$/gm, '<hr />')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/^[-*•]\s+(.*)$/gm, '<li>$1</li>')
      .replace(/\n/g, '<br />');

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
      alert(lang === 'ar' ? 'يرجى السماح بالنوافذ المنبثقة لتصدير PDF.' : 'Please allow pop-ups to export PDF.');
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html dir="${isArabic ? 'rtl' : 'ltr'}" lang="${isArabic ? 'ar' : 'en'}">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          body {
            font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
            line-height: 1.75;
            color: #1e293b;
            max-width: 800px;
            margin: 32px auto;
            padding: 0 24px;
            font-size: 14px;
          }
          h1 { font-size: 20px; border-bottom: 2px solid #4f46e5; padding-bottom: 8px; color: #0f172a; }
          h2 { font-size: 17px; color: #312e81; margin-top: 22px; }
          h3 { font-size: 15px; color: #0369a1; margin-top: 16px; }
          hr { border: none; border-top: 1px solid #cbd5e1; margin: 18px 0; }
          li { margin-bottom: 6px; }
          strong { color: #0f172a; }
          @media print { body { margin: 16px; } }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(title)}</h1>
        <div>${htmlBody}</div>
        <script>
          window.onload = () => { window.print(); };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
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
    if (!questionText.trim() || !selectedDoc || isStreaming) return;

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
      const response = await fetch(`${API_BASE}/api/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          document_id: selectedDoc.id,
          question,
          history: historyPayload,
          language: lang,
          truncate_from_count: replaceFromIndex !== undefined ? replaceFromIndex : null,
          scope: searchScope,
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
    } catch (err: any) {
      if (err.name === 'AbortError') {
        updateLastMessage((m) => ({
          ...m,
          text: m.text || '⏹ Stopped.',
        }));
      } else {
        updateLastMessage((m) => ({
          ...m,
          text: `Connection error: ${err.message}`,
          isError: true,
        }));
      }
    } finally {
      setIsStreaming(false);
      chatAbortRef.current = null;
    }
  };

  const handleRetryMessage = (modelMsgIndex: number) => {
    const prevUserMsg = messages[modelMsgIndex - 1];
    if (prevUserMsg && prevUserMsg.role === 'user') {
      submitQuestion(prevUserMsg.text, modelMsgIndex - 1);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitQuestion(inputQuestion);
  };

  const renderInlineContent = (text: string) => {
    const tokens = text.split(
      /(\[[^\[\]]+\|\s*(?:ص|p\.?|page)\s*:?\s*\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*\]|\[(?:ص|p\.?|page)\s*:?\s*\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*\]|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/gi
    );

    return tokens.map((token, index) => {
      const crossDocMatch = token.match(
        /^\[([^\[\]\|]+)\|\s*(ص|p\.?|page)\s*:?\s*(\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*)\]$/i
      );
      if (crossDocMatch) {
        const docTitle = crossDocMatch[1].trim();
        const isArabic = /ص/.test(crossDocMatch[2]);
        const pageNumbers = crossDocMatch[3].match(/\d+/g) || [];
        const matchedDoc = findDocByTitle(docTitle);
        const shortTitle = docTitle.replace(/\.pdf$/i, '');

        return (
          <React.Fragment key={index}>
            {pageNumbers.map((numStr, pIdx) => {
              const pageNum = parseInt(numStr, 10);
              const label =
                pIdx === 0
                  ? isArabic
                    ? `${shortTitle} • ص: ${pageNum}`
                    : `${shortTitle} • p. ${pageNum}`
                  : isArabic
                  ? `ص: ${pageNum}`
                  : `p. ${pageNum}`;
              return (
                <button
                  key={`${index}-${pIdx}`}
                  onClick={() => jumpToDocumentAndPage(matchedDoc?.id, pageNum)}
                  title={`${t.jumpTooltip} ${pageNum}`}
                  className="mx-1 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500/20 to-cyan-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-200 border border-amber-400/35 hover:border-cyan-300 hover:text-white transition-all shadow-sm cursor-pointer"
                >
                  <BookOpen className="w-3 h-3 text-amber-300 shrink-0" />
                  <span className="truncate max-w-[180px]">{label}</span>
                </button>
              );
            })}
          </React.Fragment>
        );
      }

      const citationGroupMatch = token.match(
        /^\[(?:ص|p\.?|page)\s*:?\s*\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*\]$/i
      );
      if (citationGroupMatch) {
        const pageNumbers = token.match(/\d+/g) || [];
        const isArabic = /ص/.test(token);

        return (
          <React.Fragment key={index}>
            {pageNumbers.map((numStr, pIdx) => {
              const pageNum = parseInt(numStr, 10);
              const label = isArabic ? `ص: ${pageNum}` : `p. ${pageNum}`;
              return (
                <button
                  key={`${index}-${pIdx}`}
                  onClick={() => jumpToPage(pageNum)}
                  title={`${t.jumpTooltip} ${pageNum}`}
                  className="mx-1 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-500/20 to-cyan-500/20 px-2.5 py-0.5 text-xs font-semibold text-cyan-300 border border-cyan-400/30 hover:border-cyan-300 hover:from-violet-500/40 hover:to-cyan-500/40 hover:text-white transition-all shadow-sm cursor-pointer"
                >
                  <BookOpen className="w-3 h-3 text-cyan-400" />
                  <span>{label}</span>
                </button>
              );
            })}
          </React.Fragment>
        );
      }

      const boldMatch = token.match(/^\*\*([^*]+)\*\*$/);
      if (boldMatch) {
        return (
          <strong key={index} className="font-semibold text-white">
            {boldMatch[1]}
          </strong>
        );
      }

      const italicMatch = token.match(/^\*([^*\n]+)\*$/);
      if (italicMatch) {
        return (
          <em key={index} className="italic text-slate-300">
            {italicMatch[1]}
          </em>
        );
      }

      const codeMatch = token.match(/^`([^`]+)`$/);
      if (codeMatch) {
        return (
          <code
            key={index}
            dir="ltr"
            className="px-1.5 py-0.5 mx-0.5 rounded-md bg-white/[0.08] text-cyan-200 font-mono text-xs"
          >
            {codeMatch[1]}
          </code>
        );
      }

      return <span key={index}>{token}</span>;
    });
  };

  const renderRichMarkdown = (text: string) => {
    const segments = text.split(/(```[\s\S]*?```)/g);
    return segments.map((segment, segIdx) => {
      if (segment.startsWith('```') && segment.endsWith('```')) {
        const lines = segment.slice(3, -3).split('\n');
        const langTag = lines[0]?.trim() || '';
        const codeBody = lines.slice(1).join('\n');
        return <CodeBlock key={segIdx} language={langTag} code={codeBody} />;
      }

      const lines = segment.split('\n');
      return (
        <div key={segIdx} className="space-y-1.5">
          {lines.map((line, lIdx) => {
            const trimmed = line.trim();
            if (!trimmed) return <div key={lIdx} className="h-1.5" />;

            if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
              return <hr key={lIdx} className="my-3 border-white/[0.08]" />;
            }
            if (trimmed.startsWith('### ')) {
              return (
                <h4 key={lIdx} className="text-sm font-bold text-cyan-300 pt-2">
                  {renderInlineContent(trimmed.slice(4))}
                </h4>
              );
            }
            if (trimmed.startsWith('## ')) {
              return (
                <h3
                  key={lIdx}
                  className="text-base font-bold text-white pt-3 pb-1 border-b border-white/[0.07]"
                >
                  {renderInlineContent(trimmed.slice(3))}
                </h3>
              );
            }
            if (trimmed.startsWith('# ')) {
              return (
                <h2 key={lIdx} className="text-lg font-extrabold text-white pt-3">
                  {renderInlineContent(trimmed.slice(2))}
                </h2>
              );
            }
            if (trimmed.startsWith('> ')) {
              return (
                <blockquote
                  key={lIdx}
                  className="border-s-2 border-cyan-400 ps-3 py-1 my-1 text-slate-300 italic bg-white/[0.02] rounded-e-lg"
                >
                  {renderInlineContent(trimmed.slice(2))}
                </blockquote>
              );
            }
            if (/^[-*•]\s+/.test(trimmed)) {
              return (
                <div key={lIdx} className="flex items-start gap-2 ps-1">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-violet-400 shrink-0" />
                  <div className="flex-1">{renderInlineContent(trimmed.replace(/^[-*•]\s+/, ''))}</div>
                </div>
              );
            }
            const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
            if (numMatch) {
              return (
                <div key={lIdx} className="flex items-start gap-2 ps-1">
                  <span className="font-semibold text-cyan-400 shrink-0">{numMatch[1]}</span>
                  <div className="flex-1">{renderInlineContent(numMatch[2])}</div>
                </div>
              );
            }

            return <p key={lIdx}>{renderInlineContent(line)}</p>;
          })}
        </div>
      );
    });
  };

  const correctScoreCount = quizQuestions.reduce((acc, q, idx) => {
    return selectedAnswers[idx] === q.correct_index ? acc + 1 : acc;
  }, 0);

  const totalExactOccurrences = exactResults.reduce((acc, r) => acc + r.match_count, 0);

  return (
    <div
      dir={t.dir}
      className="relative flex h-screen bg-[#06070C] text-slate-100 overflow-hidden font-sans selection:bg-violet-500/30 selection:text-violet-200"
    >
      {/* Ambient Aurora Background Lighting */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -start-32 w-96 h-96 rounded-full bg-violet-600/15 blur-[120px]" />
        <div className="absolute top-1/3 end-1/4 w-[28rem] h-[28rem] rounded-full bg-cyan-500/10 blur-[140px]" />
        <div className="absolute -bottom-32 start-1/3 w-96 h-96 rounded-full bg-fuchsia-600/10 blur-[130px]" />
      </div>

      {/* Glassmorphic Sidebar */}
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

        <div className="p-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            onChange={handleFileInputChange}
            className="hidden"
          />
          {isUploading ? (
            <div className="flex gap-2">
              <div className="flex-1 py-2.5 px-3 rounded-xl bg-violet-600/20 border border-violet-500/30 text-cyan-300 font-medium text-xs flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span className="truncate">{t.uploadingBtn}</span>
              </div>
              <button
                onClick={handleCancelUploadOrIndexing}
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

          {backgroundJob && backgroundJob.status === 'indexing' && (
            <div className="mt-3 p-2.5 rounded-xl bg-white/[0.03] border border-cyan-500/25">
              <div className="flex items-center justify-between text-[11px] mb-1.5 gap-2">
                <span className="text-cyan-300 font-medium truncate">{backgroundJob.step}</span>
                <button
                  onClick={handleCancelUploadOrIndexing}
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
                  onClick={() => selectDocument(doc.id)}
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
                    onClick={(e) => handleDeleteDocument(doc.id, e)}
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
      </aside>

      {/* Main Split-Screen Workspace */}
      {selectedDoc ? (
        <main className="relative z-10 flex-1 min-h-0 flex p-3 gap-3 overflow-hidden">
          {/* Interactive PDF Viewer Card */}
          <section className="w-1/2 min-h-0 rounded-2xl border border-white/[0.08] bg-[#0B0D15]/80 backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl">
            <div className="h-14 px-4 border-b border-white/[0.07] flex items-center justify-between bg-white/[0.02]">
              <div className="flex items-center gap-2.5 truncate">
                <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center shrink-0">
                  <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                </div>
                <span className="text-sm font-medium text-slate-200 truncate" dir="auto">
                  {selectedDoc.title}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 bg-black/40 px-2 py-1 rounded-xl border border-white/[0.07]">
                <button
                  onClick={() => jumpToPage(pdfPage - 1)}
                  disabled={pdfPage <= 1}
                  className="p-1 rounded-lg hover:bg-white/10 disabled:opacity-30 text-slate-300 transition cursor-pointer"
                >
                  {t.dir === 'rtl' ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronLeft className="w-3.5 h-3.5" />
                  )}
                </button>
                <span className="text-[11px] text-slate-400 px-1">{t.pageLabel}</span>
                <input
                  type="number"
                  min={1}
                  max={selectedDoc.total_pages}
                  value={pdfPage}
                  onChange={(e) => jumpToPage(Number(e.target.value))}
                  className="w-12 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] text-center text-xs font-semibold text-cyan-300 focus:outline-none focus:border-violet-500"
                />
                <span className="text-[11px] text-slate-500 px-1">/ {selectedDoc.total_pages}</span>
                <button
                  onClick={() => jumpToPage(pdfPage + 1)}
                  disabled={pdfPage >= selectedDoc.total_pages}
                  className="p-1 rounded-lg hover:bg-white/10 disabled:opacity-30 text-slate-300 transition cursor-pointer"
                >
                  {t.dir === 'rtl' ? (
                    <ChevronLeft className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex-1 bg-[#08090F]">
              <iframe
                key={`${selectedDoc.id}-${pdfPage}`}
                src={`${API_BASE}/files/${selectedDoc.id}.pdf#page=${pdfPage}`}
                className="w-full h-full border-0"
                title={selectedDoc.title}
              />
            </div>
          </section>

          {/* AI Research Studio Card */}
          <section className="w-1/2 min-h-0 rounded-2xl border border-white/[0.08] bg-[#0B0D15]/80 backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl">
            <div className="h-14 px-3.5 border-b border-white/[0.07] flex items-center justify-between gap-2 bg-white/[0.02]">
              <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/[0.06] shrink-0">
                <button
                  onClick={() => setActiveTab('chat')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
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
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'summary'
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/25'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{t.tabSummary}</span>
                </button>
                <button
                  onClick={() => setActiveTab('study')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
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
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'search'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold shadow-md shadow-amber-500/25'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{t.tabSearch}</span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                {messages.length > 0 && activeTab === 'chat' && !isStreaming && (
                  <>
                    <button
                      onClick={handleExportChat}
                      className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-white px-2 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 transition cursor-pointer"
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
                          buildFullChatMarkdown(),
                          `${cleanName}-chat.docx`
                        );
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:text-white px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 transition cursor-pointer"
                      title="Export conversation as Word (.docx)"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Word</span>
                    </button>
                    <button
                      onClick={() => exportAsPdf(selectedDoc.title, buildFullChatMarkdown())}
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

            {activeTab === 'search' ? (
              <div className="flex-1 min-h-0 overflow-y-auto p-5 bg-dot-grid space-y-4">
                <div className="p-4 rounded-2xl bg-[#0E111B]/95 border border-white/[0.08] shadow-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                        <Search className="w-4 h-4 text-amber-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          {lang === 'ar'
                            ? 'محرك البحث الحرفي الفوري'
                            : lang === 'fr'
                            ? 'Recherche Exacte par Mot-Clé'
                            : 'Exact Keyword & Phrase Finder'}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {lang === 'ar'
                            ? 'اعثر على كل الصفحات التي وردت فيها كلمة أو عبارة بدقة وانتقل إليها فوراً'
                            : 'Locate every exact occurrence across pages and jump straight to the source'}
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex items-center bg-black/50 p-0.5 rounded-lg border border-white/[0.1]">
                      <button
                        type="button"
                        onClick={() => setSearchScope('single')}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                          searchScope === 'single'
                            ? 'bg-violet-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <FileText className="w-3 h-3" />
                        <span>{t.scopeSingle}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSearchScope('all')}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                          searchScope === 'all'
                            ? 'bg-gradient-to-r from-amber-500 to-cyan-500 text-slate-950 font-bold shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Library className="w-3 h-3" />
                        <span>{t.scopeAll}</span>
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleRunExactSearch} className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        dir="auto"
                        value={keywordQuery}
                        onChange={(e) => setKeywordQuery(e.target.value)}
                        placeholder={
                          lang === 'ar'
                            ? 'اكتب كلمة، مصطلحاً، أو نص حديث للبحث الحرفي...'
                            : 'Enter an exact word, term, or phrase...'
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/[0.1] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/70"
                      />
                      {keywordQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setKeywordQuery('');
                            setExactResults([]);
                            setLastSearchedTerm('');
                          }}
                          className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={!keywordQuery.trim() || isSearchingKeywords}
                      className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-40 text-slate-950 text-xs font-bold shadow-lg shadow-amber-500/20 transition cursor-pointer"
                    >
                      {isSearchingKeywords ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Search className="w-3.5 h-3.5" />
                      )}
                      <span>{lang === 'ar' ? 'بحث' : 'Find'}</span>
                    </button>
                  </form>

                  {lastSearchedTerm && !isSearchingKeywords && (
                    <div className="pt-1 flex items-center justify-between text-xs text-slate-400">
                      <span>
                        {lang === 'ar'
                          ? `تم العثور على ${totalExactOccurrences} تطابق في ${exactResults.length} صفحة لـ «${lastSearchedTerm}»`
                          : `Found ${totalExactOccurrences} matches across ${exactResults.length} pages for "${lastSearchedTerm}"`}
                      </span>
                    </div>
                  )}
                </div>

                {exactResults.length > 0 ? (
                  <div className="space-y-2.5">
                    {exactResults.map((res, rIdx) => {
                      const shortDoc = res.document_title.replace(/\.pdf$/i, '');
                      const isOtherDoc = res.document_id !== selectedDoc.id;
                      return (
                        <div
                          key={rIdx}
                          onClick={() => jumpToDocumentAndPage(res.document_id, res.page_number)}
                          dir="auto"
                          className="group p-4 rounded-2xl bg-[#0E111B]/95 hover:bg-[#141827] border border-white/[0.08] hover:border-amber-400/45 transition-all cursor-pointer shadow-md space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                                  isOtherDoc
                                    ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                                    : 'bg-cyan-500/15 text-cyan-300 border-cyan-400/35'
                                }`}
                              >
                                <BookOpen className="w-3 h-3" />
                                <span>
                                  {t.sourceRef}: {res.page_number}
                                </span>
                              </span>
                              <span className="text-xs font-medium text-slate-400 truncate">
                                {shortDoc}
                              </span>
                            </div>
                            <span className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white/[0.05] text-amber-300">
                              {lang === 'ar'
                                ? `${res.match_count} تطابق`
                                : `${res.match_count} match${res.match_count > 1 ? 'es' : ''}`}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {highlightSearchTerm(res.snippet, lastSearchedTerm)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : lastSearchedTerm && !isSearchingKeywords ? (
                  <div className="p-8 rounded-2xl border border-dashed border-white/[0.1] text-center space-y-1.5">
                    <p className="text-sm font-semibold text-slate-300">
                      {lang === 'ar'
                        ? `لا توجد نتائج مطابقة للعبارة «${lastSearchedTerm}»`
                        : `No exact matches found for "${lastSearchedTerm}"`}
                    </p>
                    <p className="text-xs text-slate-500">
                      {lang === 'ar'
                        ? 'جرّب البحث بكلمة مفردة أو التبديل إلى نطاق «كل الخزنة».'
                        : 'Try a shorter keyword or switch scope to "All Vault".'}
                    </p>
                  </div>
                ) : (
                  <div className="p-8 rounded-2xl border border-dashed border-white/[0.1] text-center space-y-2">
                    <Search className="w-10 h-10 text-amber-400/70 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">
                      {lang === 'ar'
                        ? 'ابحث عن أي لفظ أو مصطلح في ثوانٍ'
                        : 'Search any exact word or phrase in milliseconds'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {lang === 'ar'
                        ? 'انقر على أي نتيجة للانتقال فوراً إلى رقم الصفحة داخل عارض PDF.'
                        : 'Click any result card to jump straight to that page in the PDF viewer.'}
                    </p>
                  </div>
                )}
              </div>
            ) : activeTab === 'study' ? (
              <div className="flex-1 min-h-0 overflow-y-auto p-5 bg-dot-grid space-y-4">
                <div className="p-4 rounded-2xl bg-[#0E111B]/95 border border-white/[0.08] shadow-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                        <GraduationCap className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          {lang === 'ar'
                            ? 'مولّد الاختبارات التفاعلية والبطاقات التعليمية'
                            : lang === 'fr'
                            ? 'Générateur de Quiz & Flashcards Interactifs'
                            : 'Interactive Quiz & Flashcards Studio'}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {searchScope === 'all'
                            ? lang === 'ar'
                              ? 'النطاق الحالي: جميع كتب خزنة المعرفة'
                              : 'Scope: All Vault Books'
                            : lang === 'ar'
                            ? `النطاق الحالي: ${selectedDoc.title}`
                            : `Scope: ${selectedDoc.title}`}
                        </p>
                      </div>
                    </div>

                    {(quizQuestions.length > 0 || flashcards.length > 0) && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            const cleanName = selectedDoc.title.replace(/\.pdf$/i, '');
                            downloadMarkdownFile(`${cleanName}-study-kit.md`, buildStudyKitMarkdown());
                          }}
                          className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 transition cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>.md</span>
                        </button>
                        <button
                          onClick={() => {
                            const cleanName = selectedDoc.title.replace(/\.pdf$/i, '');
                            exportAsDocx(
                              `${selectedDoc.title} - Study Kit`,
                              buildStudyKitMarkdown(),
                              `${cleanName}-study-kit.docx`
                            );
                          }}
                          className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 transition cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Word</span>
                        </button>
                        <button
                          onClick={() =>
                            exportAsPdf(`${selectedDoc.title} - Study Kit`, buildStudyKitMarkdown())
                          }
                          className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 transition cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>PDF</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      dir="auto"
                      value={studyTopic}
                      onChange={(e) => setStudyTopic(e.target.value)}
                      placeholder={
                        lang === 'ar'
                          ? 'موضوع أو فصل محدد (اختياري، اتركه فارغاً ليشمل الكتاب)...'
                          : 'Optional specific topic or chapter (leave blank for full book)...'
                      }
                      className="flex-1 px-3 py-2 rounded-xl bg-black/40 border border-white/[0.1] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/60"
                    />
                    <button
                      onClick={handleGenerateStudyKit}
                      disabled={isGeneratingStudyKit}
                      className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 disabled:opacity-50 text-white text-xs font-semibold shadow-lg shadow-emerald-600/20 transition cursor-pointer"
                    >
                      {isGeneratingStudyKit ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>{lang === 'ar' ? 'جاري الإعداد...' : 'Generating...'}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'ar' ? 'توليد اختبار وبطاقات' : 'Generate Quiz & Cards'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {(quizQuestions.length > 0 || flashcards.length > 0) && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex bg-[#0E111B] p-1 rounded-xl border border-white/[0.08]">
                        <button
                          onClick={() => setStudySubTab('quiz')}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                            studySubTab === 'quiz'
                              ? 'bg-emerald-600 text-white shadow'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'ar'
                              ? `الاختبار التفاعلي (${quizQuestions.length})`
                              : `Interactive Quiz (${quizQuestions.length})`}
                          </span>
                        </button>
                        <button
                          onClick={() => setStudySubTab('flashcards')}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                            studySubTab === 'flashcards'
                              ? 'bg-cyan-600 text-white shadow'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'ar'
                              ? `البطاقات التعليمية (${flashcards.length})`
                              : `Flashcards (${flashcards.length})`}
                          </span>
                        </button>
                      </div>

                      {studySubTab === 'quiz' && Object.keys(selectedAnswers).length > 0 && (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                            <Award className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'ar'
                                ? `النتيجة: ${correctScoreCount} / ${quizQuestions.length}`
                                : `Score: ${correctScoreCount} / ${quizQuestions.length}`}
                            </span>
                          </span>
                          <button
                            onClick={() => setSelectedAnswers({})}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-400 hover:text-white transition cursor-pointer"
                            title={lang === 'ar' ? 'إعادة المحاولة' : 'Reset Quiz'}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {studySubTab === 'quiz' ? (
                      <div className="space-y-4">
                        {quizQuestions.map((q, qIdx) => {
                          const userChoice = selectedAnswers[qIdx];
                          const isAnswered = userChoice !== undefined;
                          const matchedDoc = q.document_title
                            ? findDocByTitle(q.document_title)
                            : undefined;

                          return (
                            <div
                              key={qIdx}
                              dir="auto"
                              className="p-5 rounded-2xl bg-[#0E111B]/95 border border-white/[0.08] shadow-lg space-y-3"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <p className="text-sm font-bold text-white leading-relaxed">
                                  <span className="text-emerald-400 me-1.5">{qIdx + 1}.</span>
                                  {q.question}
                                </p>
                              </div>

                              <div className="space-y-2">
                                {q.options.map((opt, oIdx) => {
                                  const isSelected = userChoice === oIdx;
                                  const isCorrect = q.correct_index === oIdx;

                                  let optionStyle =
                                    'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.08] text-slate-200';
                                  if (isAnswered) {
                                    if (isCorrect) {
                                      optionStyle =
                                        'bg-emerald-500/20 border-emerald-400/60 text-emerald-100 font-semibold';
                                    } else if (isSelected && !isCorrect) {
                                      optionStyle =
                                        'bg-rose-500/20 border-rose-400/60 text-rose-200';
                                    } else {
                                      optionStyle =
                                        'bg-white/[0.01] border-white/[0.05] text-slate-500';
                                    }
                                  }

                                  return (
                                    <button
                                      key={oIdx}
                                      disabled={isAnswered}
                                      onClick={() =>
                                        setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                                      }
                                      className={`w-full text-start px-3.5 py-2.5 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 cursor-pointer ${optionStyle}`}
                                    >
                                      <span>{opt}</span>
                                      {isAnswered && isCorrect && (
                                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                                      )}
                                      {isAnswered && isSelected && !isCorrect && (
                                        <X className="w-4 h-4 text-rose-400 shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>

                              {isAnswered && (
                                <div className="mt-3 pt-3 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <p className="text-slate-300 leading-relaxed flex-1">
                                    <span className="font-semibold text-cyan-300 me-1">
                                      {lang === 'ar' ? 'التعليل:' : 'Explanation:'}
                                    </span>
                                    {q.explanation}
                                  </p>
                                  <button
                                    onClick={() =>
                                      jumpToDocumentAndPage(matchedDoc?.id, q.page_number)
                                    }
                                    className="shrink-0 inline-flex items-center gap-1 rounded-full bg-cyan-500/15 hover:bg-cyan-500/30 px-2.5 py-1 text-xs font-semibold text-cyan-300 border border-cyan-400/30 transition cursor-pointer"
                                  >
                                    <BookOpen className="w-3 h-3" />
                                    <span>
                                      {t.sourceRef}: {q.page_number}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      flashcards.length > 0 && (
                        <div className="space-y-4">
                          {(() => {
                            const card = flashcards[currentCardIndex] || flashcards[0];
                            const matchedDoc = card.document_title
                              ? findDocByTitle(card.document_title)
                              : undefined;
                            return (
                              <>
                                <div
                                  onClick={() => setIsCardFlipped((f) => !f)}
                                  dir="auto"
                                  className={`min-h-[240px] p-7 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between shadow-2xl ${
                                    isCardFlipped
                                      ? 'bg-gradient-to-br from-cyan-950/60 to-[#0E111B] border-cyan-400/40'
                                      : 'bg-gradient-to-br from-violet-950/50 to-[#0E111B] border-violet-400/35 hover:border-violet-300/60'
                                  }`}
                                >
                                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                                    <span className="font-semibold uppercase tracking-wider text-cyan-300">
                                      {isCardFlipped
                                        ? lang === 'ar'
                                          ? 'الإجابة والشرح'
                                          : 'Answer & Insight'
                                        : lang === 'ar'
                                        ? 'السؤال / المفهوم'
                                        : 'Prompt / Concept'}
                                    </span>
                                    <span>
                                      {currentCardIndex + 1} / {flashcards.length}
                                    </span>
                                  </div>

                                  <div className="my-6 text-center">
                                    <p className="text-base sm:text-lg font-bold text-white leading-relaxed">
                                      {isCardFlipped ? card.back : card.front}
                                    </p>
                                  </div>

                                  <div className="flex items-center justify-between pt-3 border-t border-white/[0.08]">
                                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                      <Eye className="w-3.5 h-3.5 text-violet-400" />
                                      <span>
                                        {lang === 'ar'
                                          ? 'انقر لقلب البطاقة'
                                          : 'Click card to flip'}
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        jumpToDocumentAndPage(matchedDoc?.id, card.page_number);
                                      }}
                                      className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 hover:bg-cyan-500/30 px-2.5 py-0.5 text-xs font-semibold text-cyan-300 border border-cyan-400/30 transition cursor-pointer"
                                    >
                                      <BookOpen className="w-3 h-3" />
                                      <span>
                                        {t.sourceRef}: {card.page_number}
                                      </span>
                                    </button>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    onClick={() => {
                                      setIsCardFlipped(false);
                                      setCurrentCardIndex((i) => Math.max(0, i - 1));
                                    }}
                                    disabled={currentCardIndex === 0}
                                    className="px-4 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] disabled:opacity-30 border border-white/[0.08] text-xs font-semibold text-slate-200 transition cursor-pointer"
                                  >
                                    {lang === 'ar' ? 'السابق' : 'Previous'}
                                  </button>

                                  <button
                                    onClick={handleShuffleFlashcards}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs text-slate-300 transition cursor-pointer"
                                  >
                                    <Shuffle className="w-3.5 h-3.5 text-cyan-400" />
                                    <span>{lang === 'ar' ? 'خلط' : 'Shuffle'}</span>
                                  </button>

                                  <button
                                    onClick={() => {
                                      setIsCardFlipped(false);
                                      setCurrentCardIndex((i) =>
                                        Math.min(flashcards.length - 1, i + 1)
                                      );
                                    }}
                                    disabled={currentCardIndex >= flashcards.length - 1}
                                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 disabled:opacity-30 text-xs font-semibold text-white transition cursor-pointer"
                                  >
                                    {lang === 'ar' ? 'التالي' : 'Next'}
                                  </button>
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      )
                    )}
                  </>
                )}

                {quizQuestions.length === 0 && flashcards.length === 0 && !isGeneratingStudyKit && (
                  <div className="p-8 rounded-2xl border border-dashed border-white/[0.1] text-center space-y-2">
                    <GraduationCap className="w-10 h-10 text-emerald-400/70 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">
                      {lang === 'ar'
                        ? 'اضغط على «توليد اختبار وبطاقات» لبدء المراجعة التفاعلية'
                        : 'Click "Generate Quiz & Cards" to start interactive practice'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {lang === 'ar'
                        ? 'يتم بناء الأسئلة والبطاقات مباشرة من نصوص الكتاب مع روابط الصفحات.'
                        : 'Questions and flashcards are grounded directly in your indexed pages.'}
                    </p>
                  </div>
                )}
              </div>
            ) : activeTab === 'summary' ? (
              <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-dot-grid">
                <div
                  dir="auto"
                  className="leading-relaxed text-sm text-slate-200 bg-[#0E111B]/90 p-6 rounded-2xl border border-white/[0.08] shadow-xl"
                >
                  <div className="flex flex-wrap justify-end gap-2 mb-4 pb-3 border-b border-white/[0.07]">
                    <button
                      onClick={handleRegenerateSummary}
                      disabled={isGeneratingSummary}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 border border-emerald-500/30 text-emerald-300 hover:text-white transition cursor-pointer"
                    >
                      {isGeneratingSummary ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isGeneratingSummary
                          ? lang === 'ar'
                            ? 'جاري التوليد...'
                            : 'Generating...'
                          : lang === 'ar'
                          ? 'توليد / تحديث الملخص'
                          : 'Generate / Refresh Brief'}
                      </span>
                    </button>
                    {selectedDoc.summary && (
                      <>
                        <button
                          onClick={() => {
                            const cleanName = selectedDoc.title.replace(/\.pdf$/i, '');
                            downloadMarkdownFile(`${cleanName}-summary.md`, selectedDoc.summary || '');
                          }}
                          className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 hover:text-white transition cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>.md</span>
                        </button>
                        <button
                          onClick={() => {
                            const cleanName = selectedDoc.title.replace(/\.pdf$/i, '');
                            exportAsDocx(
                              `${selectedDoc.title} - Executive Brief`,
                              selectedDoc.summary || '',
                              `${cleanName}-summary.docx`
                            );
                          }}
                          className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 hover:text-white transition cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Word</span>
                        </button>
                        <button
                          onClick={() => exportAsPdf(`${selectedDoc.title} - Summary`, selectedDoc.summary || '')}
                          className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 hover:text-white transition cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                      </>
                    )}
                  </div>
                  {selectedDoc.summary ? renderRichMarkdown(selectedDoc.summary) : t.noSummary}
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5 bg-dot-grid">
                  {messages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-center px-6">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-violet-500/20 to-cyan-500/20 border border-white/10 flex items-center justify-center mb-4 shadow-lg">
                        <Compass className="w-7 h-7 text-cyan-300" />
                      </div>
                      <h3 className="text-lg font-bold text-white mb-1.5">
                        {t.emptyChatTitle}
                      </h3>
                      <p className="text-xs text-slate-400 max-w-md mb-6 leading-relaxed">
                        {t.emptyChatDesc}
                      </p>

                      <div className="w-full max-w-md space-y-2">
                        {t.suggestedPrompts.map((promptText, pIdx) => (
                          <button
                            key={pIdx}
                            onClick={() => submitQuestion(promptText)}
                            className="w-full text-start px-4 py-2.5 rounded-xl bg-white/[0.03] hover:bg-violet-500/15 border border-white/[0.08] hover:border-violet-500/40 text-xs text-slate-300 hover:text-white transition-all flex items-center justify-between group cursor-pointer"
                          >
                            <span>{promptText}</span>
                            <Sparkles className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 transition" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`animate-message flex flex-col ${
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        dir="auto"
                        className={`relative group max-w-[92%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-600/20 whitespace-pre-wrap'
                            : msg.isError
                            ? 'bg-rose-950/40 border border-rose-500/35 text-rose-200 shadow-lg'
                            : 'bg-[#111420]/95 border border-white/[0.08] text-slate-200 shadow-lg'
                        }`}
                      >
                        {msg.text ? (
                          <>
                            {msg.role === 'model' ? renderRichMarkdown(msg.text) : msg.text}
                            {msg.role === 'model' && !isStreaming && (
                              <div className="mt-3 pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[10px] font-mono text-slate-500">
                                  {msg.modelUsed || ''}
                                  {msg.responseTime ? ` • ${msg.responseTime}` : ''}
                                </span>
                                <div className="flex items-center gap-2.5">
                                  <button
                                    onClick={() => handleRetryMessage(idx)}
                                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-violet-300 transition cursor-pointer"
                                    title={t.retryBtn}
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>{t.retryBtn}</span>
                                  </button>
                                  <button
                                    onClick={() => handleCopyText(msg.text, idx)}
                                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300 transition cursor-pointer"
                                    title={t.copyTooltip}
                                  >
                                    {copiedIndex === idx ? (
                                      <>
                                        <Check className="w-3 h-3 text-emerald-400" />
                                        <span className="text-emerald-400">Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        <span>Copy</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    onClick={() => {
                                      const cleanName = (selectedDoc?.title || 'FolioMind').replace(/\.pdf$/i, '');
                                      downloadMarkdownFile(`${cleanName}-note-${idx + 1}.md`, msg.text);
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300 transition cursor-pointer"
                                    title="Download response (.md)"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>.md</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      const cleanName = (selectedDoc?.title || 'FolioMind').replace(/\.pdf$/i, '');
                                      exportAsDocx(
                                        selectedDoc?.title || 'FolioMind',
                                        msg.text,
                                        `${cleanName}-note-${idx + 1}.docx`
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-sky-300 transition cursor-pointer"
                                    title="Export response as Word (.docx)"
                                  >
                                    <FileText className="w-3 h-3" />
                                    <span>Word</span>
                                  </button>
                                  <button
                                    onClick={() => exportAsPdf(selectedDoc?.title || 'FolioMind', msg.text)}
                                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-violet-300 transition cursor-pointer"
                                    title="Export response as PDF"
                                  >
                                    <FileText className="w-3 h-3" />
                                    <span>PDF</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-2.5 text-cyan-300 text-xs font-medium">
                            <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
                            <span>{t.searchingState}</span>
                            <span className="font-mono text-[11px] text-slate-400">
                              ({elapsedSeconds.toFixed(1)}s)
                            </span>
                          </span>
                        )}
                      </div>

                      {msg.role === 'model' && msg.sources && msg.sources.length > 0 && (
                        <div className="mt-2 max-w-[92%] flex flex-wrap gap-1.5">
                          {msg.sources.slice(0, 5).map((src, sIdx) => {
                            const isOtherDoc =
                              src.document_id && src.document_id !== selectedDoc.id;
                            const shortDocTitle = src.document_title
                              ? src.document_title.replace(/\.pdf$/i, '')
                              : '';
                            return (
                              <button
                                key={sIdx}
                                onClick={() =>
                                  jumpToDocumentAndPage(src.document_id, src.page_number)
                                }
                                className={`text-[11px] px-2.5 py-1 rounded-lg bg-[#111420] border text-slate-300 hover:text-white flex items-center gap-1.5 transition cursor-pointer ${
                                  isOtherDoc
                                    ? 'border-amber-500/35 hover:bg-amber-500/20 hover:border-amber-400/60'
                                    : 'border-white/[0.08] hover:bg-violet-500/20 hover:border-violet-500/40'
                                }`}
                                title={src.snippet}
                              >
                                <BookOpen
                                  className={`w-3 h-3 shrink-0 ${
                                    isOtherDoc ? 'text-amber-400' : 'text-cyan-400'
                                  }`}
                                />
                                {isOtherDoc && shortDocTitle && (
                                  <span className="text-amber-200 font-medium truncate max-w-[130px]">
                                    {shortDocTitle} •
                                  </span>
                                )}
                                <span>
                                  {t.sourceRef} {src.page_number}
                                </span>
                                <span className="text-slate-600">•</span>
                                <span className="text-emerald-400 font-mono text-[10px]">
                                  {src.score.toFixed(3)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {msg.role === 'model' &&
                        !isStreaming &&
                        idx === messages.length - 1 &&
                        msg.followups &&
                        msg.followups.length > 0 && (
                          <div className="mt-3 max-w-[92%] space-y-1.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              {t.followUpLabel}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.followups.map((fq, fIdx) => (
                                <button
                                  key={fIdx}
                                  onClick={() => submitQuestion(fq)}
                                  className="text-start text-xs px-3 py-1.5 rounded-xl bg-violet-500/10 hover:bg-violet-500/25 border border-violet-500/25 hover:border-violet-400/50 text-violet-200 hover:text-white transition cursor-pointer"
                                >
                                  {fq}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                <div className="px-4 pb-4 pt-2 bg-gradient-to-t from-[#0B0D15] via-[#0B0D15]/95 to-transparent space-y-2">
                  {!isStreaming && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      <div className="shrink-0 inline-flex items-center bg-black/50 p-0.5 rounded-lg border border-white/[0.1]">
                        <button
                          type="button"
                          onClick={() => setSearchScope('single')}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                            searchScope === 'single'
                              ? 'bg-violet-600 text-white shadow-sm'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <FileText className="w-3 h-3" />
                          <span>{t.scopeSingle}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSearchScope('all')}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                            searchScope === 'all'
                              ? 'bg-gradient-to-r from-amber-500 to-cyan-500 text-slate-950 font-bold shadow-sm'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Library className="w-3 h-3" />
                          <span>{t.scopeAll}</span>
                        </button>
                      </div>

                      <div className="h-4 w-[1px] bg-white/[0.08] shrink-0 mx-0.5" />

                      {t.quickActions.map((qa, qIdx) => {
                        const icons = [ListChecks, Lightbulb, Code2, HelpCircle];
                        const IconComp = icons[qIdx % icons.length];
                        return (
                          <button
                            key={qIdx}
                            type="button"
                            onClick={() => submitQuestion(qa.prompt)}
                            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-violet-500/15 border border-white/[0.07] hover:border-violet-500/35 text-[11px] text-slate-300 hover:text-white transition cursor-pointer"
                          >
                            <IconComp className="w-3 h-3 text-cyan-400" />
                            <span>{qa.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <form
                    onSubmit={handleFormSubmit}
                    className={`flex items-center gap-2 p-1.5 rounded-2xl bg-[#111420] border transition-all ${
                      searchScope === 'all'
                        ? 'border-amber-500/35 focus-within:border-amber-400/70 focus-within:shadow-[0_0_20px_rgba(245,158,11,0.15)]'
                        : 'border-white/[0.1] focus-within:border-violet-500/60 focus-within:shadow-[0_0_20px_rgba(139,92,246,0.15)]'
                    }`}
                  >
                    <input
                      type="text"
                      dir="auto"
                      value={inputQuestion}
                      onChange={(e) => setInputQuestion(e.target.value)}
                      placeholder={
                        searchScope === 'all' ? t.inputPlaceholderAll : t.inputPlaceholder
                      }
                      className="flex-1 px-3.5 py-2 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
                    />
                    {isStreaming ? (
                      <button
                        type="button"
                        onClick={handleStopStreaming}
                        className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                        title={t.stopBtn}
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>{t.stopBtn}</span>
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!inputQuestion.trim()}
                        className={`p-2.5 rounded-xl disabled:opacity-40 text-white flex items-center justify-center transition-all shadow-md cursor-pointer ${
                          searchScope === 'all'
                            ? 'bg-gradient-to-r from-amber-500 to-cyan-500 hover:from-amber-400 hover:to-cyan-400 text-slate-950'
                            : 'bg-gradient-to-r from-violet-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400'
                        }`}
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    )}
                  </form>
                </div>
              </>
            )}
          </section>
        </main>
      ) : (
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
                    handleCancelUploadOrIndexing();
                  }}
                  className="mt-5 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-300 text-xs font-semibold transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t.stopBtn}</span>
                </button>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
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
      )}
    </div>
  );
}