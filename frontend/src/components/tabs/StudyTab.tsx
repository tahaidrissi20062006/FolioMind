import React from 'react';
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
  const answeredCount = Object.keys(selectedAnswers).length;
  const correctScoreCount = quizQuestions.reduce((acc, q, idx) => {
    return selectedAnswers[idx] === q.correct_index ? acc + 1 : acc;
  }, 0);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent">
      {/* Top Study Controls */}
      <div className="p-4 border-b border-white/[0.06] bg-[#13151A]/40 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-teal-500/12 border border-teal-400/20 flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4 text-teal-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold text-[#ECEEF2] truncate">
                {lang === 'ar'
                  ? 'مولّد الاختبارات والبطاقات التعليمية'
                  : lang === 'fr'
                    ? 'Quiz & Flashcards Interactifs'
                    : 'Interactive Quiz & Flashcards Studio'}
              </h3>
              <p className="text-[11px] text-[#7E8594] truncate" dir="auto">
                {searchScope === 'all'
                  ? lang === 'ar'
                    ? 'النطاق: جميع مصادر خزنة المعرفة'
                    : lang === 'fr'
                      ? 'Portée : Toute la bibliothèque'
                      : 'Scope: All Vault Books'
                  : lang === 'ar'
                    ? `النطاق: ${selectedDoc.title}`
                    : lang === 'fr'
                      ? `Portée : ${selectedDoc.title}`
                      : `Scope: ${selectedDoc.title}`}
              </p>
            </div>
          </div>

          {(quizQuestions.length > 0 || flashcards.length > 0) && (
            <div className="flex items-center gap-1">
              <button
                type="button"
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
                className="inline-flex items-center gap-1 text-[10.5px] px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <Download className="w-3 h-3 text-cyan-300" />
                <span>.md</span>
              </button>
              <button
                type="button"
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
                className="inline-flex items-center gap-1 text-[10.5px] px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-sky-300" />
                <span>Word</span>
              </button>
              <button
                type="button"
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
                className="inline-flex items-center gap-1 text-[10.5px] px-2.5 py-1 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[#B8BEC9] hover:text-white transition cursor-pointer"
              >
                <FileText className="w-3 h-3 text-indigo-300" />
                <span>PDF</span>
              </button>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onGenerateStudyKit();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            dir="auto"
            value={studyTopic}
            onChange={(e) => setStudyTopic(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'موضوع أو فصل محدد (اختياري، اتركه فارغاً لكامل المستند)...'
                : lang === 'fr'
                  ? 'Chapitre ou sujet précis (laisser vide pour tout le document)...'
                  : 'Optional specific topic or chapter (leave blank for full book)...'
            }
            disabled={isGeneratingStudyKit}
            className="flex-1 px-3.5 py-2 rounded-xl bg-[#0E1015]/85 border border-white/[0.08] text-xs text-[#ECEEF2] placeholder-[#666D7A] focus:outline-none focus:border-teal-400/50 transition"
          />
          <button
            type="submit"
            disabled={isGeneratingStudyKit}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-teal-400/90 hover:bg-teal-300 disabled:opacity-45 text-[#0B0C0F] text-xs font-semibold transition cursor-pointer"
          >
            {isGeneratingStudyKit ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>
                  {lang === 'ar'
                    ? 'جاري الإعداد...'
                    : lang === 'fr'
                      ? 'Génération...'
                      : 'Generating...'}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {lang === 'ar'
                    ? 'توليد اختبار وبطاقات'
                    : lang === 'fr'
                      ? 'Générer Quiz & Cartes'
                      : 'Generate Quiz & Cards'}
                </span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Study Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
        {quizQuestions.length > 0 || flashcards.length > 0 ? (
          <div className="max-w-[74ch] mx-auto space-y-4 pb-8">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex bg-[#0E1015]/80 p-1 rounded-full border border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setStudySubTab('quiz')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                    studySubTab === 'quiz'
                      ? 'bg-teal-500/20 text-teal-200 border border-teal-400/25'
                      : 'text-[#7E8594] hover:text-[#ECEEF2]'
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'ar'
                      ? `الاختبار التفاعلي (${quizQuestions.length})`
                      : lang === 'fr'
                        ? `Quiz interactif (${quizQuestions.length})`
                        : `Interactive Quiz (${quizQuestions.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudySubTab('flashcards')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                    studySubTab === 'flashcards'
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/25'
                      : 'text-[#7E8594] hover:text-[#ECEEF2]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'ar'
                      ? `البطاقات التعليمية (${flashcards.length})`
                      : lang === 'fr'
                        ? `Flashcards (${flashcards.length})`
                        : `Flashcards (${flashcards.length})`}
                  </span>
                </button>
              </div>

              {studySubTab === 'quiz' && answeredCount > 0 && (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 border border-emerald-400/25 text-emerald-200 text-xs font-medium">
                    <Award className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'ar'
                        ? `النتيجة: ${correctScoreCount} / ${quizQuestions.length}`
                        : lang === 'fr'
                          ? `Score : ${correctScoreCount} / ${quizQuestions.length}`
                          : `Score: ${correctScoreCount} / ${quizQuestions.length}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedAnswers({})}
                    className="p-1.5 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.07] text-[#8A91A0] hover:text-[#ECEEF2] transition cursor-pointer"
                    title={
                      lang === 'ar'
                        ? 'إعادة المحاولة'
                        : lang === 'fr'
                          ? 'Recommencer'
                          : 'Reset Quiz'
                    }
                    aria-label="Reset quiz"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {studySubTab === 'quiz' ? (
              <div className="space-y-3.5">
                {quizQuestions.length > 0 && (
                  <div className="h-1.5 w-full rounded-full bg-[#171A21] overflow-hidden border border-white/[0.05]">
                    <div
                      className="h-full bg-teal-400/80 transition-all duration-300"
                      style={{
                        width: `${Math.round((answeredCount / quizQuestions.length) * 100)}%`,
                      }}
                    />
                  </div>
                )}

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
                      className="p-5 rounded-2xl bg-[#171A21] border border-white/[0.06] space-y-3.5"
                    >
                      <p className="text-[13.5px] font-semibold text-[#ECEEF2] leading-relaxed">
                        <span className="text-teal-300 me-1.5">{qIdx + 1}.</span>
                        {q.question}
                      </p>

                      <div className="space-y-2">
                        {q.options.map((opt, oIdx) => {
                          const isSelected = userChoice === oIdx;
                          const isCorrect = q.correct_index === oIdx;

                          let optionStyle =
                            'bg-[#0E1015]/75 hover:bg-[#1C2028] border-white/[0.07] text-[#DCE0E8]';
                          if (isAnswered) {
                            if (isCorrect) {
                              optionStyle =
                                'bg-emerald-500/15 border-emerald-400/40 text-emerald-100 font-medium';
                            } else if (isSelected && !isCorrect) {
                              optionStyle =
                                'bg-rose-500/12 border-rose-400/35 text-rose-200';
                            } else {
                              optionStyle =
                                'bg-[#0E1015]/40 border-white/[0.04] text-[#666D7A]';
                            }
                          }

                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={isAnswered}
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                              }
                              className={`w-full text-start px-3.5 py-2.5 rounded-xl border text-[12.5px] transition-all flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${optionStyle}`}
                            >
                              <span>{opt}</span>
                              {isAnswered && isCorrect && (
                                <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                              )}
                              {isAnswered && isSelected && !isCorrect && (
                                <X className="w-4 h-4 text-rose-300 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {isAnswered && (
                        <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
                          <p className="text-[#B8BEC9] leading-relaxed flex-1">
                            <span className="font-semibold text-teal-300 me-1">
                              {lang === 'ar'
                                ? 'التعليل:'
                                : lang === 'fr'
                                  ? 'Explication :'
                                  : 'Explanation:'}
                            </span>
                            {q.explanation}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              onJumpToDocumentAndPage(matchedDoc?.id, q.page_number)
                            }
                            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#8C9BFF]/12 hover:bg-[#8C9BFF]/22 px-2.5 py-0.5 text-[11px] font-medium text-[#B8C2FF] border border-[#8C9BFF]/25 transition cursor-pointer"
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
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setIsCardFlipped((f) => !f);
                            }
                          }}
                          className={`min-h-[260px] p-7 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between shadow-sm ${
                            isCardFlipped
                              ? 'bg-[#152024] border-teal-400/30'
                              : 'bg-[#1A1D24] border-white/[0.08] hover:border-[#8C9BFF]/35'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] text-[#7E8594]">
                            <span
                              className={`font-medium uppercase tracking-wider ${
                                isCardFlipped ? 'text-teal-300' : 'text-[#9AA8FF]'
                              }`}
                            >
                              {isCardFlipped
                                ? lang === 'ar'
                                  ? 'الإجابة والشرح'
                                  : lang === 'fr'
                                    ? 'Réponse & explication'
                                    : 'Answer & Insight'
                                : lang === 'ar'
                                  ? 'السؤال / المفهوم'
                                  : lang === 'fr'
                                    ? 'Question / concept'
                                    : 'Prompt / Concept'}
                            </span>
                            <span className="font-mono">
                              {currentCardIndex + 1} / {flashcards.length}
                            </span>
                          </div>

                          <div className="my-6 text-center px-2">
                            <p className="text-[16px] sm:text-[18px] font-semibold text-[#ECEEF2] leading-[1.7]">
                              {isCardFlipped ? card.back : card.front}
                            </p>
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06]">
                            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#7E8594]">
                              <Eye className="w-3.5 h-3.5 text-[#9AA8FF]" />
                              <span>
                                {lang === 'ar'
                                  ? 'انقر لقلب البطاقة'
                                  : lang === 'fr'
                                    ? 'Cliquez pour retourner'
                                    : 'Click card to flip'}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onJumpToDocumentAndPage(matchedDoc?.id, card.page_number);
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-[#8C9BFF]/12 hover:bg-[#8C9BFF]/22 px-2.5 py-0.5 text-[11px] font-medium text-[#B8C2FF] border border-[#8C9BFF]/25 transition cursor-pointer"
                            >
                              <BookOpen className="w-3 h-3" />
                              <span>
                                {t.sourceRef}: {card.page_number}
                              </span>
                            </button>
                          </div>
                        </div>

                        {/* Subtle Progress Bar */}
                        <div className="h-1 w-full rounded-full bg-[#171A21] overflow-hidden">
                          <div
                            className="h-full bg-[#8C9BFF]/80 transition-all duration-200"
                            style={{
                              width: `${Math.round(((currentCardIndex + 1) / flashcards.length) * 100)}%`,
                            }}
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsCardFlipped(false);
                              setCurrentCardIndex((i) => Math.max(0, i - 1));
                            }}
                            disabled={currentCardIndex === 0}
                            className="px-4 py-2 rounded-full bg-[#171A21] hover:bg-[#232732] disabled:opacity-30 border border-white/[0.08] text-xs font-medium text-[#DCE0E8] transition cursor-pointer"
                          >
                            {lang === 'ar'
                              ? 'السابق'
                              : lang === 'fr'
                                ? 'Précédent'
                                : 'Previous'}
                          </button>

                          <button
                            type="button"
                            onClick={onShuffleFlashcards}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#171A21] hover:bg-[#232732] border border-white/[0.08] text-xs text-[#B8BEC9] hover:text-white transition cursor-pointer"
                          >
                            <Shuffle className="w-3.5 h-3.5 text-teal-300" />
                            <span>
                              {lang === 'ar'
                                ? 'خلط'
                                : lang === 'fr'
                                  ? 'Mélanger'
                                  : 'Shuffle'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsCardFlipped(false);
                              setCurrentCardIndex((i) =>
                                Math.min(flashcards.length - 1, i + 1)
                              );
                            }}
                            disabled={currentCardIndex >= flashcards.length - 1}
                            className="px-4 py-2 rounded-full bg-[#ECEEF2] hover:bg-white disabled:opacity-30 text-xs font-semibold text-[#0B0C0F] transition cursor-pointer"
                          >
                            {lang === 'ar'
                              ? 'التالي'
                              : lang === 'fr'
                                ? 'Suivant'
                                : 'Next'}
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )
            )}
          </div>
        ) : !isGeneratingStudyKit ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-2xl bg-teal-500/12 border border-teal-400/20 flex items-center justify-center mb-3.5">
              <GraduationCap className="w-6 h-6 text-teal-300" />
            </div>
            <h4 className="text-[14px] font-semibold text-[#ECEEF2] mb-1.5">
              {lang === 'ar'
                ? 'اضغط على «توليد اختبار وبطاقات» لبدء المراجعة'
                : lang === 'fr'
                  ? 'Cliquez sur « Générer Quiz & Cartes » pour réviser'
                  : 'Click "Generate Quiz & Cards" to start interactive practice'}
            </h4>
            <p className="text-xs text-[#7E8594] max-w-md leading-relaxed">
              {lang === 'ar'
                ? 'تُبنى الأسئلة والبطاقات مباشرة من نصوص الكتاب مع أزرار للانتقال إلى الصفحات.'
                : lang === 'fr'
                  ? 'Les questions et flashcards sont ancrées dans vos pages indexées avec liens directs.'
                  : 'Questions and flashcards are grounded directly in your indexed pages.'}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
