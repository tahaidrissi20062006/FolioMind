import type { LangCode } from '../types';

export interface TranslationSchema {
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
  scopeGeneral: string;
  suggestedPrompts: string[];
  quickActions: { label: string; prompt: string }[];
  searchingState: string;
  followUpLabel: string;
  sourceRef: string;
  inputPlaceholder: string;
  inputPlaceholderAll: string;
  inputPlaceholderGeneral: string;
  welcomeTitle: string;
  welcomeHighlight: string;
  welcomeDesc: string;
  dropzoneTitle: string;
  dropzoneSub: string;
  openGeneralChatBtn: string;
  features: string[];
  jumpTooltip: string;
  copyTooltip: string;
  auth: {
    loginTitle: string;
    registerTitle: string;
    loginSubtitle: string;
    registerSubtitle: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    loginSubmit: string;
    registerSubmit: string;
    switchToRegister: string;
    switchToLogin: string;
    logoutBtn: string;
  };
}

export const TRANSLATIONS: Record<LangCode, TranslationSchema> = {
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
      'Switch between Current Doc, All Vault books, or General AI for any question inside or outside your library.',
    scopeSingle: 'Current Doc',
    scopeAll: 'All Vault',
    scopeGeneral: 'General AI',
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
    inputPlaceholderGeneral: 'Ask General AI anything (coding, science, writing, ideas)...',
    welcomeTitle: 'Transform massive documents into',
    welcomeHighlight: 'verifiable intelligence.',
    welcomeDesc:
      'Upload PDF books, research papers, or encyclopedias up to thousands of pages. FolioMind opens them in seconds and grounds every answer with one-click page citations.',
    dropzoneTitle: 'Drop your PDF here, or click to browse',
    dropzoneSub: 'Instant loading for 30 to 5,000+ page PDFs in English, French & Arabic',
    openGeneralChatBtn: 'Or start chatting with General AI immediately',
    features: ['Instant Sub-2s Opening', 'Cross-Book Vault RAG', 'General AI + Word/PDF Studio'],
    jumpTooltip: 'Jump to page',
    copyTooltip: 'Copy response',
    auth: {
      loginTitle: 'Sign in to FolioMind',
      registerTitle: 'Create your Research Vault',
      loginSubtitle: 'Access your private indexed library, citations, and AI research sessions.',
      registerSubtitle: 'Start indexing PDFs, generating quizzes, and chatting with isolated storage.',
      fullNameLabel: 'Full Name',
      fullNamePlaceholder: 'e.g. Mohamed Taha Idrissi',
      emailLabel: 'Email Address',
      emailPlaceholder: 'you@example.com',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Minimum 8 characters',
      loginSubmit: 'Sign In',
      registerSubmit: 'Create Account',
      switchToRegister: "Don't have an account? Create one",
      switchToLogin: 'Already have an account? Sign in',
      logoutBtn: 'Sign Out',
    },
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
      'Basculez entre le document actuel, toute votre bibliothèque ou l’IA Générale pour toute question.',
    scopeSingle: 'Ce document',
    scopeAll: 'Tout le coffre',
    scopeGeneral: 'IA Générale',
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
    inputPlaceholderGeneral: 'Posez n’importe quelle question à l’IA Générale (code, sciences, rédaction)...',
    welcomeTitle: 'Transformez vos documents massifs en',
    welcomeHighlight: 'intelligence vérifiable.',
    welcomeDesc:
      'Importez des livres ou encyclopédies PDF jusqu’à 5 000 pages. FolioMind les ouvre en quelques secondes avec des citations interactives.',
    dropzoneTitle: 'Glissez votre PDF ici, ou cliquez pour parcourir',
    dropzoneSub: 'Ouverture instantanée (30 à 5 000+ pages) en Français, Anglais et Arabe',
    openGeneralChatBtn: 'Ou discuter directement avec l’IA Générale',
    features: ['Ouverture Instantanée', 'Recherche Multi-Livres', 'IA Générale & Export Word/PDF'],
    jumpTooltip: 'Aller à la page',
    copyTooltip: 'Copier la réponse',
    auth: {
      loginTitle: 'Connexion à FolioMind',
      registerTitle: 'Créer votre espace de recherche',
      loginSubtitle: 'Accédez à votre bibliothèque privée, vos citations et vos sessions IA.',
      registerSubtitle: 'Indexez vos PDF, générez des quiz et discutez en toute confidentialité.',
      fullNameLabel: 'Nom complet',
      fullNamePlaceholder: 'ex. Mohamed Taha Idrissi',
      emailLabel: 'Adresse e-mail',
      emailPlaceholder: 'vous@exemple.com',
      passwordLabel: 'Mot de passe',
      passwordPlaceholder: '8 caractères minimum',
      loginSubmit: 'Se connecter',
      registerSubmit: 'Créer un compte',
      switchToRegister: 'Pas encore de compte ? Créer un compte',
      switchToLogin: 'Déjà inscrit ? Se connecter',
      logoutBtn: 'Déconnexion',
    },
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
    emptyChatTitle: 'حاور خزنة معرفتك أو اسأل المساعد العام',
    emptyChatDesc:
      'بدّل بين «المستند الحالي» أو «كل الخزنة» للتوثيق من الكتب، أو اختر «مساعد عام» لأي سؤال خارج الكتب.',
    scopeSingle: 'المستند الحالي',
    scopeAll: 'كل الخزنة',
    scopeGeneral: 'مساعد عام',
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
    inputPlaceholderGeneral: 'اسأل المساعد العام في أي مجال (برمجة، علوم، صياغة، ثقافة عامة)...',
    welcomeTitle: 'حوّل الكتب والموسوعات الضخمة إلى',
    welcomeHighlight: 'معرفة موثّقة بدقة.',
    welcomeDesc:
      'ارفع الكتب والأبحاث حتى 5000 صفحة بصيغة PDF؛ يفتحها FolioMind في ثوانٍ معدودة ويُوثّق كل إجابة بزر ينقلك للصفحة فوراً.',
    dropzoneTitle: 'اسحب ملف PDF وأفلته هنا، أو انقر للاختيار',
    dropzoneSub: 'فتح فوري للملفات من 30 إلى 5000+ صفحة بالعربية والفرنسية والإنجليزية',
    openGeneralChatBtn: 'أو ابدأ محادثة حرة مع المساعد العام فوراً بدون رفع ملف',
    features: ['فتح فوري في ثوانٍ', 'بحث شامل ومساعد عام', 'تصدير Word و PDF واختبارات'],
    jumpTooltip: 'الانتقال إلى الصفحة',
    copyTooltip: 'نسخ الإجابة',
    auth: {
      loginTitle: 'تسجيل الدخول إلى FolioMind',
      registerTitle: 'إنشاء خزنة معرفة خاصة بك',
      loginSubtitle: 'ادخل إلى مكتبتك المفهرسة، اقتباساتك، ومحادثاتك البحثية المعزولة بأمان.',
      registerSubtitle: 'أنشئ حسابك لرفع كتب PDF، توليد الاختبارات، والبحث الذكي في مساحة خاصة.',
      fullNameLabel: 'الاسم الكامل',
      fullNamePlaceholder: 'مثال: محمد طه جمال الإدريسي',
      emailLabel: 'البريد الإلكتروني',
      emailPlaceholder: 'you@example.com',
      passwordLabel: 'كلمة المرور',
      passwordPlaceholder: '8 أحرف على الأقل',
      loginSubmit: 'تسجيل الدخول',
      registerSubmit: 'إنشاء الحساب',
      switchToRegister: 'ليس لديك حساب؟ أنشئ حساباً جديداً',
      switchToLogin: 'لديك حساب بالفعل؟ سجّل الدخول',
      logoutBtn: 'تسجيل الخروج',
    },
  },
};