import {
  Award,
  BookOpen,
  Check,
  Download,
  Eye,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  Loader2,
  RotateCcw,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  DocumentItem,
  FlashcardItem,
  LangCode,
  QuizItem,
  SearchScope,
} from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import {
  buildStudyKitMarkdown,
  downloadMarkdownFile,
  exportAsDocx,
  exportAsPdf,
} from '../../utils/exportUtils';

interface StudyTabProps {
  t: TranslationSchema;
  lang: LangCode;
  selectedDoc: DocumentItem;
  searchScope: SearchScope;
  studySubTab: 'quiz' | 'flashcards';
  setStudySubTab: (tab: 'quiz' | 'flashcards') => void;
  studyTopic: string;
  setStudyTopic: (topic: string) => void;
  isGeneratingStudyKit: boolean;
  quizQuestions: QuizItem[];
  selectedAnswers: Record<number, number>;
  setSelectedAnswers: React.Dispatch<React.SetStateAction<Record<number, number>>>;
  flashcards: FlashcardItem[];
  currentCardIndex: number;
  setCurrentCardIndex: React.Dispatch<React.SetStateAction<number>>;
  isCardFlipped: boolean;
  setIsCardFlipped: React.Dispatch<React.SetStateAction<boolean>>;
  findDocByTitle: (rawTitle: string) => DocumentItem | undefined;
  onGenerateStudyKit: () => void;
  onShuffleFlashcards: () => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
}

export function StudyTab({
  t,
  lang,
  selectedDoc,
  searchScope,
  studySubTab,
  setStudySubTab,
  studyTopic,
  setStudyTopic,
  isGeneratingStudyKit,
  quizQuestions,
  selectedAnswers,
  setSelectedAnswers,
  flashcards,
  currentCardIndex,
  setCurrentCardIndex,
  isCardFlipped,
  setIsCardFlipped,
  findDocByTitle,
  onGenerateStudyKit,
  onShuffleFlashcards,
  onJumpToDocumentAndPage,
}: StudyTabProps) {
  const cleanName = selectedDoc.title.replace(/\.pdf$/i, '');
  const correctScoreCount = quizQuestions.reduce((acc, q, idx) => {
    return selectedAnswers[idx] === q.correct_index ? acc + 1 : acc;
  }, 0);

  return (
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
                onClick={() =>
                  downloadMarkdownFile(
                    `${cleanName}-study-kit.md`,
                    buildStudyKitMarkdown(
                      selectedDoc.title,
                      lang,
                      t.sourceRef,
                      quizQuestions,
                      flashcards
                    )
                  )
                }
                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 transition cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>.md</span>
              </button>
              <button
                onClick={() =>
                  exportAsDocx(
                    `${selectedDoc.title} - Study Kit`,
                    buildStudyKitMarkdown(
                      selectedDoc.title,
                      lang,
                      t.sourceRef,
                      quizQuestions,
                      flashcards
                    ),
                    `${cleanName}-study-kit.docx`,
                    lang
                  )
                }
                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 transition cursor-pointer"
              >
                <FileText className="w-3 h-3" />
                <span>Word</span>
              </button>
              <button
                onClick={() =>
                  exportAsPdf(
                    `${selectedDoc.title} - Study Kit`,
                    buildStudyKitMarkdown(
                      selectedDoc.title,
                      lang,
                      t.sourceRef,
                      quizQuestions,
                      flashcards
                    ),
                    lang
                  )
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
            onClick={onGenerateStudyKit}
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
                            optionStyle = 'bg-rose-500/20 border-rose-400/60 text-rose-200';
                          } else {
                            optionStyle = 'bg-white/[0.01] border-white/[0.05] text-slate-500';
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
                            onJumpToDocumentAndPage(matchedDoc?.id, q.page_number)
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
                              onJumpToDocumentAndPage(matchedDoc?.id, card.page_number);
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
                          onClick={onShuffleFlashcards}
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
  );
}