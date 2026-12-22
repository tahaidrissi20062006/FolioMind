import type { LangCode } from '../types';

export interface TranslationSchema {
  dir: 'ltr' | 'rtl';
  badge: string;
  subtitle: string;
  uploadBtn: string;
  uploadingBtn: string;
  addUrlBtn: string;
  urlPlaceholder: string;
  ingestUrlSubmit: string;
  ingestingUrlBtn: string;
  openOriginalUrl: string;
  sectionLabel: string;
  allFoldersLabel: string;
  newFolderTooltip: string;
  folderNamePlaceholder: string;
  createFolderBtn: string;
  deleteFolderConfirm: string;
  noFolderOption: string;
  newChatSessionBtn: string;
  renameSessionTooltip: string;
  deleteSessionConfirm: string;
  stopBtn: string;
  clearChatBtn: string;
  retryBtn: string;
  copyBtn: string;
  copiedBtn: string;
  exportBtn: string;
  exportMdLabel: string;
  exportDocxLabel: string;
  exportPdfLabel: string;
  sendLabel: string;
  closeLabel: string;
  scoreLabel: string;
  libraryTitle: string;
  emptyLibrary: string;
  pages: string;
  deleteConfirm: string;
  pageLabel: string;
  tabChat: string;
  tabSummary: string;
  tabStudy: string;
  tabSearch: string;
  tabMindMap: string;
  tabCompare: string;
  tabReport: string;
  mindMapTitle: string;
  mindMapDesc: string;
  mindMapGenerateBtn: string;
  mindMapGeneratingBtn: string;
  mindMapTopicPlaceholder: string;
  mindMapExpandAll: string;
  mindMapCollapseAll: string;
  compareTitle: string;
  compareDesc: string;
  compareBtn: string;
  compareGeneratingBtn: string;
  compareQueryPlaceholder: string;
  compareSideAPlaceholder: string;
  compareSideBPlaceholder: string;
  evidenceMatrixTitle: string;
  reportTitle: string;
  reportDesc: string;
  reportGenerateBtn: string;
  reportGeneratingBtn: string;
  reportTopicPlaceholder: string;
  reportAbstractLabel: string;
  reportConclusionLabel: string;
  reportReferencesLabel: string;
  reportEditBtn: string;
  reportDoneEditBtn: string;
  noSummary: string;
  emptyChatTitle: string;
  emptyChatDesc: string;
  scopeSingle: string;
  scopeAll: string;
  scopeGeneral: string;
  suggestedPrompts: string[];
  generalSuggestedPrompts: string[];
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
  pdfViewer: {
    loadError: string;
    openNewTab: string;
    loading: string;
    unavailable: string;
    showNativeToolbar: string;
    hideNativeToolbar: string;
    previousPage: string;
    nextPage: string;
  };
  exportPdf: {
    defaultTitle: string;
    questionLabel: string;
    assistantLabel: string;
    generalModeLabel: string;
    assistantModeLabel: string;
    quizTitle: string;
    flashcardsTitle: string;
    explanationLabel: string;
    frontLabel: string;
    backLabel: string;
    sourcesLabel: string;
    footerText: string;
    popupBlocked: string;
  };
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
  tabNotes: string;
  notesTitle: string;
  notesDesc: string;
  noteTitlePlaceholder: string;
  noteContentPlaceholder: string;
  noteSaveBtn: string;
  noteSavingBtn: string;
  notesEmpty: string;
  mobileReaderBtn: string;
  mobileStudioBtn: string;
  mobileLibraryBtn: string;
}

export const TRANSLATIONS: Record<LangCode, TranslationSchema> = {
  en: {
    dir: 'ltr',
    badge: 'HYBRID VECTOR + RRF ENGINE',
    subtitle: 'AI Research Studio',
    uploadBtn: 'New PDF',
    uploadingBtn: 'Extracting Text...',
    addUrlBtn: 'Add Web URL',
    urlPlaceholder: 'Paste article or PDF link (https://...)',
    ingestUrlSubmit: 'Index URL',
    ingestingUrlBtn: 'Fetching URL...',
    openOriginalUrl: 'Open Source',
    sectionLabel: 'Section',
    allFoldersLabel: 'All',
    newFolderTooltip: 'Create new folder',
    folderNamePlaceholder: 'Folder name (e.g. AI Research)...',
    createFolderBtn: 'Create',
    deleteFolderConfirm: 'Delete this folder? Documents inside will remain in your library.',
    noFolderOption: 'No folder',
    newChatSessionBtn: 'New Chat',
    renameSessionTooltip: 'Rename session',
    deleteSessionConfirm: 'Delete this chat session and its messages?',
    stopBtn: 'Stop',
    clearChatBtn: 'Clear Chat',
    retryBtn: 'Retry',
    copyBtn: 'Copy',
    copiedBtn: 'Copied',
    exportBtn: 'Export',
    exportMdLabel: 'Markdown (.md)',
    exportDocxLabel: 'Word (.docx)',
    exportPdfLabel: 'PDF (.pdf)',
    sendLabel: 'Send',
    closeLabel: 'Close',
    scoreLabel: 'Score',
    libraryTitle: 'Knowledge Vault',
    emptyLibrary: 'No documents in this view',
    pages: 'pages',
    deleteConfirm: 'Delete this document and its vector embeddings permanently?',
    pageLabel: 'Page',
    tabChat: 'Assistant',
    tabSummary: 'Brief',
    tabStudy: 'Quiz',
    tabSearch: 'Find',
    tabMindMap: 'Map',
    tabCompare: 'Compare',
    tabReport: 'Report',
    mindMapTitle: 'Interactive Knowledge Map',
    mindMapDesc: 'Visualize core themes, subtopics, and jump directly to cited pages.',
    mindMapGenerateBtn: 'Generate Map',
    mindMapGeneratingBtn: 'Mapping Concepts...',
    mindMapTopicPlaceholder: 'Optional topic focus (leave empty for full document)...',
    mindMapExpandAll: 'Expand All',
    mindMapCollapseAll: 'Collapse',
    compareTitle: 'Comparative Analysis & Evidence Matrix',
    compareDesc: 'Compare concepts or sources side-by-side with page-cited evidence rows.',
    compareBtn: 'Run Comparison',
    compareGeneratingBtn: 'Analyzing Sources...',
    compareQueryPlaceholder: 'Topic or question to compare (e.g. sincerity, repentance, prayer)...',
    compareSideAPlaceholder: 'Side A / Source A (optional)',
    compareSideBPlaceholder: 'Side B / Source B (optional)',
    evidenceMatrixTitle: 'Cited Evidence Matrix',
    reportTitle: 'AI Research Report Builder',
    reportDesc: 'Generate editable, page-cited research papers and export to Word or PDF.',
    reportGenerateBtn: 'Build Report',
    reportGeneratingBtn: 'Drafting Report...',
    reportTopicPlaceholder: 'Research title or thesis statement to draft...',
    reportAbstractLabel: 'Executive Abstract',
    reportConclusionLabel: 'Conclusion',
    reportReferencesLabel: 'Cited Page References',
    reportEditBtn: 'Edit Text',
    reportDoneEditBtn: 'Done',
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
    generalSuggestedPrompts: [
      'Build a study roadmap to master Retrieval-Augmented Generation',
      'Write a clean Python FastAPI endpoint with async streaming',
      'Draft a structured project summary I can export to PDF',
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
      'Upload PDF books, research papers, or index web articles directly via URL. FolioMind grounds every answer with one-click page citations.',
    dropzoneTitle: 'Drop your PDF here, or click to browse',
    dropzoneSub: 'Instant loading for 30 to 5,000+ page PDFs in English, French & Arabic',
    openGeneralChatBtn: 'Or start chatting with General AI immediately',
    features: ['AI Research Report Builder', 'Comparative Evidence Matrix', 'PDF & Web URL Ingestion'],
    jumpTooltip: 'Jump to page',
    copyTooltip: 'Copy response',
    pdfViewer: {
      loadError: 'Unable to load protected PDF document.',
      openNewTab: 'Open in new tab',
      loading: 'Loading PDF...',
      unavailable: 'PDF unavailable.',
      showNativeToolbar: 'Show zoom, find & print controls',
      hideNativeToolbar: 'Hide browser PDF toolbar',
      previousPage: 'Previous page',
      nextPage: 'Next page',
    },
    exportPdf: {
      defaultTitle: 'FolioMind Export',
      questionLabel: 'Question',
      assistantLabel: 'FolioMind AI',
      generalModeLabel: 'General AI • FolioMind',
      assistantModeLabel: 'Document Assistant • FolioMind',
      quizTitle: 'Interactive Quiz',
      flashcardsTitle: 'Flashcards',
      explanationLabel: 'Explanation',
      frontLabel: 'Front',
      backLabel: 'Back',
      sourcesLabel: 'Sources',
      footerText: 'FolioMind Research Workspace',
      popupBlocked: 'Pop-up window was blocked by your browser. Please allow pop-ups to export as PDF.',
    },
    auth: {
      loginTitle: 'Sign in to FolioMind',
      registerTitle: 'Create your Research Vault',
      loginSubtitle: 'Access your private indexed library, citations, and AI research sessions.',
      registerSubtitle: 'Start indexing PDFs, web articles, and generating quizzes in isolated storage.',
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
    tabNotes: 'Notes',
    notesTitle: 'Smart Notes & Page Bookmarks',
    notesDesc: 'Save key quotes and research notes linked directly to document pages.',
    noteTitlePlaceholder: 'Note heading (optional)...',
    noteContentPlaceholder: 'Write a note or paste an important quote from this page...',
    noteSaveBtn: 'Save Note',
    noteSavingBtn: 'Saving...',
    notesEmpty: 'No saved notes yet. Capture your first quote or insight above.',
    mobileReaderBtn: 'Reader',
    mobileStudioBtn: 'AI Studio',
    mobileLibraryBtn: 'Vault',
  },
  fr: {
    dir: 'ltr',
    badge: 'MOTEUR HYBRIDE VECTEUR + RRF',
    subtitle: 'Studio de Recherche IA',
    uploadBtn: 'Nouveau PDF',
    uploadingBtn: 'Extraction...',
    addUrlBtn: 'Ajouter URL',
    urlPlaceholder: 'Collez un lien d’article ou PDF (https://...)',
    ingestUrlSubmit: 'Indexer',
    ingestingUrlBtn: 'Extraction du lien...',
    openOriginalUrl: 'Source',
    sectionLabel: 'Section',
    allFoldersLabel: 'Tout',
    newFolderTooltip: 'Créer un dossier',
    folderNamePlaceholder: 'Nom du dossier (ex. IA, Cours)...',
    createFolderBtn: 'Créer',
    deleteFolderConfirm: 'Supprimer ce dossier ? Les documents restent dans votre bibliothèque.',
    noFolderOption: 'Sans dossier',
    newChatSessionBtn: 'Nouvelle session',
    renameSessionTooltip: 'Renommer la session',
    deleteSessionConfirm: 'Supprimer cette session de discussion ?',
    stopBtn: 'Arrêter',
    clearChatBtn: 'Effacer',
    retryBtn: 'Réessayer',
    copyBtn: 'Copier',
    copiedBtn: 'Copié',
    exportBtn: 'Exporter',
    exportMdLabel: 'Markdown (.md)',
    exportDocxLabel: 'Word (.docx)',
    exportPdfLabel: 'PDF (.pdf)',
    sendLabel: 'Envoyer',
    closeLabel: 'Fermer',
    scoreLabel: 'Score',
    libraryTitle: 'Bibliothèque',
    emptyLibrary: 'Aucun document dans cette vue',
    pages: 'pages',
    deleteConfirm: 'Supprimer définitivement ce document et ses index vectoriels ?',
    pageLabel: 'Page',
    tabChat: 'Assistant',
    tabSummary: 'Synthèse',
    tabStudy: 'Quiz',
    tabSearch: 'Recherche',
    tabMindMap: 'Carte',
    tabCompare: 'Comparer',
    tabReport: 'Rapport',
    mindMapTitle: 'Carte Mentale Interactive',
    mindMapDesc: 'Visualisez les thèmes clés, sous-concepts et accédez directement aux pages citées.',
    mindMapGenerateBtn: 'Générer la carte',
    mindMapGeneratingBtn: 'Cartographie...',
    mindMapTopicPlaceholder: 'Sujet précis (laisser vide pour tout le document)...',
    mindMapExpandAll: 'Tout déplier',
    mindMapCollapseAll: 'Replier',
    compareTitle: 'Analyse Comparative & Matrice de Preuves',
    compareDesc: 'Comparez notions ou sources côte à côte avec citations de pages vérifiables.',
    compareBtn: 'Comparer',
    compareGeneratingBtn: 'Analyse en cours...',
    compareQueryPlaceholder: 'Sujet ou question à comparer (ex. sincérité, repentir, prière)...',
    compareSideAPlaceholder: 'Volet A / Source A (optionnel)',
    compareSideBPlaceholder: 'Volet B / Source B (optionnel)',
    evidenceMatrixTitle: 'Matrice des Preuves Citées',
    reportTitle: 'Générateur de Rapports Académiques',
    reportDesc: 'Rédigez un rapport structuré, modifiable et cité par page, exportable en Word/PDF.',
    reportGenerateBtn: 'Rédiger',
    reportGeneratingBtn: 'Rédaction...',
    reportTopicPlaceholder: 'Sujet ou problématique du rapport de recherche...',
    reportAbstractLabel: 'Résumé Exécutif',
    reportConclusionLabel: 'Conclusion',
    reportReferencesLabel: 'Références Citées',
    reportEditBtn: 'Modifier',
    reportDoneEditBtn: 'Terminer',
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
    generalSuggestedPrompts: [
      'Propose un plan structuré pour apprendre le RAG de A à Z',
      'Écris un endpoint FastAPI asynchrone propre en Python',
      'Rédige une fiche de synthèse prête à exporter en PDF',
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
      'Importez des livres PDF ou indexez directement des articles web par lien URL avec citations interactives.',
    dropzoneTitle: 'Glissez votre PDF ici, ou cliquez pour parcourir',
    dropzoneSub: 'Ouverture instantanée (30 à 5 000+ pages) en Français, Anglais et Arabe',
    openGeneralChatBtn: 'Ou discuter directement avec l’IA Générale',
    features: ['Générateur de Rapports IA', 'Matrice Comparative de Preuves', 'PDF & Articles Web (URL)'],
    jumpTooltip: 'Aller à la page',
    copyTooltip: 'Copier la réponse',
    pdfViewer: {
      loadError: 'Impossible de charger le document PDF protégé.',
      openNewTab: 'Ouvrir dans un nouvel onglet',
      loading: 'Chargement du PDF...',
      unavailable: 'PDF indisponible.',
      showNativeToolbar: 'Afficher les outils zoom, recherche et impression',
      hideNativeToolbar: 'Masquer la barre PDF du navigateur',
      previousPage: 'Page précédente',
      nextPage: 'Page suivante',
    },
    exportPdf: {
      defaultTitle: 'Export FolioMind',
      questionLabel: 'Question',
      assistantLabel: 'FolioMind AI',
      generalModeLabel: 'IA Générale • FolioMind',
      assistantModeLabel: 'Assistant Documentaire • FolioMind',
      quizTitle: 'Quiz interactif',
      flashcardsTitle: 'Flashcards',
      explanationLabel: 'Explication',
      frontLabel: 'Recto',
      backLabel: 'Verso',
      sourcesLabel: 'Sources',
      footerText: 'Espace de Recherche FolioMind',
      popupBlocked: 'La fenêtre contextuelle a été bloquée par le navigateur. Autorisez les pop-ups pour exporter en PDF.',
    },
    auth: {
      loginTitle: 'Connexion à FolioMind',
      registerTitle: 'Créer votre espace de recherche',
      loginSubtitle: 'Accédez à votre bibliothèque privée, vos citations et vos sessions IA.',
      registerSubtitle: 'Indexez vos PDF et articles web en toute confidentialité.',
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
    tabNotes: 'Notes',
    notesTitle: 'Notes Intelligentes & Signets',
    notesDesc: 'Enregistrez vos citations et notes liées directement aux numéros de pages.',
    noteTitlePlaceholder: 'Titre de la note (optionnel)...',
    noteContentPlaceholder: 'Écrivez une note ou collez une citation importante de cette page...',
    noteSaveBtn: 'Enregistrer',
    noteSavingBtn: 'Enregistrement...',
    notesEmpty: 'Aucune note enregistrée. Ajoutez votre première citation ci-dessus.',
    mobileReaderBtn: 'Lecteur',
    mobileStudioBtn: 'Studio IA',
    mobileLibraryBtn: 'Coffre',
  },
  ar: {
    dir: 'rtl',
    badge: 'محرك البحث الهجين VECTOR + RRF',
    subtitle: 'استوديو البحث الذكي',
    uploadBtn: 'ملف PDF',
    uploadingBtn: 'جاري الاستخراج...',
    addUrlBtn: 'إضافة رابط ويب',
    urlPlaceholder: 'الصق رابط مقال أو ملف PDF هنا (https://...)',
    ingestUrlSubmit: 'فهرسة الرابط',
    ingestingUrlBtn: 'جاري جلب الرابط...',
    openOriginalUrl: 'المصدر الأصلي',
    sectionLabel: 'قسم',
    allFoldersLabel: 'الكل',
    newFolderTooltip: 'إنشاء مجلد جديد',
    folderNamePlaceholder: 'اسم المجلد (مثل: الذكاء الاصطناعي)...',
    createFolderBtn: 'إنشاء',
    deleteFolderConfirm: 'هل تريد حذف هذا المجلد؟ ستبقى المستندات محفوظة في مكتبتك.',
    noFolderOption: 'بدون مجلد',
    newChatSessionBtn: 'جلسة جديدة',
    renameSessionTooltip: 'إعادة تسمية الجلسة',
    deleteSessionConfirm: 'هل تريد حذف هذه الجلسة ورسائلها؟',
    stopBtn: 'إيقاف',
    clearChatBtn: 'مسح المحادثة',
    retryBtn: 'إعادة المحاولة',
    copyBtn: 'نسخ',
    copiedBtn: 'تم النسخ',
    exportBtn: 'تصدير',
    exportMdLabel: 'Markdown (.md)',
    exportDocxLabel: 'Word (.docx)',
    exportPdfLabel: 'PDF (.pdf)',
    sendLabel: 'إرسال',
    closeLabel: 'إغلاق',
    scoreLabel: 'الصلة',
    libraryTitle: 'خزنة المعرفة',
    emptyLibrary: 'لا توجد مستندات في هذا القسم',
    pages: 'صفحة',
    deleteConfirm: 'هل تريد حذف هذا المستند وفهارسه المتجهة نهائياً؟',
    pageLabel: 'صفحة',
    tabChat: 'المساعد',
    tabSummary: 'الملخص',
    tabStudy: 'الاختبار',
    tabSearch: 'البحث',
    tabMindMap: 'الخريطة',
    tabCompare: 'المقارنة',
    tabReport: 'تقرير بحثي',
    mindMapTitle: 'الخريطة الذهنية التفاعلية',
    mindMapDesc: 'استكشف محاور الكتاب وفروعه بصرياً وانتقل بنقرة واحدة إلى الصفحة الموثّقة.',
    mindMapGenerateBtn: 'توليد الخريطة',
    mindMapGeneratingBtn: 'جاري بناء الخريطة...',
    mindMapTopicPlaceholder: 'موضوع محدد اختياري (اتركه فارغاً لكامل الكتاب)...',
    mindMapExpandAll: 'توسيع الكل',
    mindMapCollapseAll: 'طيّ الكل',
    compareTitle: 'المقارنة ومصفوفة الأدلة',
    compareDesc: 'قارن بين المفاهيم أو المصادر في جدول منظم مع مصفوفة أدلة وأرقام صفحات للانتقال المباشر.',
    compareBtn: 'إجراء المقارنة',
    compareGeneratingBtn: 'جاري تحليل المصادر...',
    compareQueryPlaceholder: 'موضوع أو إشكالية المقارنة (مثل: الإخلاص، التوبة، أثر الذنوب)...',
    compareSideAPlaceholder: 'الطرف الأول / مصدر أ (اختياري)',
    compareSideBPlaceholder: 'الطرف الثاني / مصدر ب (اختياري)',
    evidenceMatrixTitle: 'مصفوفة الأدلة والاقتباسات الموثّقة',
    reportTitle: 'مُنشئ الأبحاث والتقارير الموثّقة',
    reportDesc: 'ولّد بحثاً أكاديمياً متكاملاً قابلاً للتعديل مع مراجع الصفحات وتصديره إلى Word وPDF.',
    reportGenerateBtn: 'توليد التقرير',
    reportGeneratingBtn: 'جاري صياغة البحث...',
    reportTopicPlaceholder: 'عنوان البحث أو الإشكالية المراد تحرير تقرير حولها...',
    reportAbstractLabel: 'الملخص التنفيذي',
    reportConclusionLabel: 'الخاتمة',
    reportReferencesLabel: 'فهرس المراجع والصفحات الموثّقة',
    reportEditBtn: 'تعديل النص',
    reportDoneEditBtn: 'حفظ التعديل',
    noSummary: 'لا يتوفر ملخص تنفيذي لهذا المستند.',
    emptyChatTitle: 'حاور خزنة معرفتك أو اسأل المساعد العام',
    emptyChatDesc:
      'بدّل بين «المستند الحالي» أو «كل الخزنة» للتوثيق من الكتب والمقالات، أو اختر «مساعد عام» لأي سؤال خارج المكتبة.',
    scopeSingle: 'المستند الحالي',
    scopeAll: 'كل الخزنة',
    scopeGeneral: 'مساعد عام',
    suggestedPrompts: [
      'لخّص الفكرة المحورية ومنهجية المحتوى',
      'استخرج فهرس الأبواب والأقسام الرئيسية مع أرقام الصفحات',
      'قارن بين أبرز المواضيع الواردة في جميع مصادر الخزنة',
    ],
    generalSuggestedPrompts: [
      'ضع خطة عملية متدرجة لتعلّم تقنية RAG وتطبيقها',
      'اكتب مسار FastAPI نظيف في Python مع البث المباشر SSE',
      'أعدّ ورقة ملخص منظمة جاهزة للتصدير بصيغة PDF',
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
    inputPlaceholderAll: 'ابحث وقارن عبر جميع الكتب والمقالات في خزنة المعرفة...',
    inputPlaceholderGeneral: 'اسأل المساعد العام في أي مجال (برمجة، علوم، صياغة، ثقافة عامة)...',
    welcomeTitle: 'حوّل الكتب والمقالات الضخمة إلى',
    welcomeHighlight: 'معرفة موثّقة بدقة.',
    welcomeDesc:
      'ارفع كتب PDF حتى 5000 صفحة أو الصق رابط أي مقال تقني؛ يفتحها FolioMind في ثوانٍ ويُوثّق كل إجابة بزر ينقلك للموضع فوراً.',
    dropzoneTitle: 'اسحب ملف PDF وأفلته هنا، أو انقر للاختيار',
    dropzoneSub: 'فتح فوري للملفات من 30 إلى 5000+ صفحة بالعربية والفرنسية والإنجليزية',
    openGeneralChatBtn: 'أو ابدأ محادثة حرة مع المساعد العام فوراً بدون رفع ملف',
    features: ['مُنشئ الأبحاث والتقارير الموثّقة', 'مقارنة المصادر ومصفوفة الأدلة', 'فهرسة PDF وروابط الويب'],
    jumpTooltip: 'الانتقال إلى الصفحة',
    copyTooltip: 'نسخ الإجابة',
    pdfViewer: {
      loadError: 'تعذّر تحميل ملف PDF المحمي.',
      openNewTab: 'فتح في تبويب جديد',
      loading: 'جاري تحميل ملف PDF...',
      unavailable: 'ملف PDF غير متاح.',
      showNativeToolbar: 'إظهار أدوات التكبير والبحث والطباعة',
      hideNativeToolbar: 'إخفاء شريط PDF الخاص بالمتصفح',
      previousPage: 'الصفحة السابقة',
      nextPage: 'الصفحة التالية',
    },
    exportPdf: {
      defaultTitle: 'تصدير FolioMind',
      questionLabel: 'السؤال',
      assistantLabel: 'FolioMind AI',
      generalModeLabel: 'مساعد عام • FolioMind',
      assistantModeLabel: 'مساعد المستندات • FolioMind',
      quizTitle: 'الاختبار التفاعلي',
      flashcardsTitle: 'البطاقات التعليمية',
      explanationLabel: 'التعليل',
      frontLabel: 'الوجه',
      backLabel: 'الظهر',
      sourcesLabel: 'المصادر',
      footerText: 'مساحة البحث FolioMind',
      popupBlocked: 'حظر المتصفح النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة للتصدير كـ PDF.',
    },
    auth: {
      loginTitle: 'تسجيل الدخول إلى FolioMind',
      registerTitle: 'إنشاء خزنة معرفة خاصة بك',
      loginSubtitle: 'ادخل إلى مكتبتك المفهرسة، اقتباساتك، ومحادثاتك البحثية المعزولة بأمان.',
      registerSubtitle: 'أنشئ حسابك لرفع كتب PDF، فهرسة المقالات، وتوليد الاختبارات في مساحة خاصة.',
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
    tabNotes: 'ملاحظاتي',
    notesTitle: 'دفتر الملاحظات والاقتباسات الذكية',
    notesDesc: 'احفظ أهم الاقتباسات والفوائد البحثية مربوطة برقم الصفحة للرجوع الفوري.',
    noteTitlePlaceholder: 'عنوان الفائدة أو الملاحظة (اختياري)...',
    noteContentPlaceholder: 'اكتب فائدة بحثية أو الصق اقتباساً مهماً من هذه الصفحة...',
    noteSaveBtn: 'حفظ الملاحظة',
    noteSavingBtn: 'جاري الحفظ...',
    notesEmpty: 'لا توجد ملاحظات محفوظة بعد. أضف أول اقتباس أو فائدة أعلاه.',
    mobileReaderBtn: 'الكتاب',
    mobileStudioBtn: 'الاستوديو',
    mobileLibraryBtn: 'المكتبة',
  },
};