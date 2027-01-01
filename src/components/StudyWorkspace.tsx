import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  Loader2,
  Lock,
  Repeat,
  RotateCcw,
  Shuffle,
  Speech,
  Volume2,
  X,
} from 'lucide-react';
import { normalizeText } from '../data/dictionaryCatalog';
import { ImportanceSelector } from './ImportanceSelector';
import { WordEnrichment, WordSynonyms } from './WordEnrichment';
import {
  DIFFICULTY_CEFR,
  DEFAULT_WORD_IMPORTANCE,
  DIFFICULTY_LABELS,
  DifficultyLevel,
  POS_LABELS,
  RecallQuality,
  STAGE_LABELS,
  StudyPreferences,
  StudySessionItem,
  WordImportanceLevel,
} from '../domain/types';
import { useAuthState } from '../hooks/useAuth';
import { useWordEnrichment } from '../hooks/useWordEnrichment';
import { useWordSynonyms } from '../hooks/useWordSynonyms';
import { PracticeSession, StudyMetrics } from '../hooks/useStudyEngine';
import { useSpeechPlayback } from '../hooks/useSpeechPlayback';
import { formatIntervalLabel, formatShortDatePt } from '../services/dateUtils';
import { getPortuguesePronunciation } from '../services/pronunciationService';
import { ISpacedRepetitionStrategy } from '../services/spacedRepetitionStrategy';
import { speechService } from '../services/speechService';

interface StudyWorkspaceProps {
  readonly sessionQueue: readonly StudySessionItem[];
  readonly metrics: StudyMetrics;
  readonly preferences: StudyPreferences;
  readonly strategy: ISpacedRepetitionStrategy;
  readonly todayIso: string;
  readonly onSubmitReview: (
    wordId: string,
    quality: RecallQuality,
    queueType?: StudySessionItem['queueType'],
  ) => void;
  readonly onMarkAsKnown: (
    wordId: string,
    queueType?: StudySessionItem['queueType'],
  ) => void;
  readonly onToggleReviewLater: (wordId: string, deferDays?: number) => void;
  readonly onStudyReviewLater: () => void;
  readonly onReshuffleSession: () => void;
  readonly onUpdatePreferences: (patch: Partial<StudyPreferences>) => void;
  readonly onRequestExtraWords: (count?: number) => void;
  readonly onOpenDictionary: () => void;
  readonly onOpenSettings: () => void;
  readonly importanceByWordId: Record<string, WordImportanceLevel>;
  readonly onSetWordImportance: (wordId: string, importance: WordImportanceLevel) => void;
  readonly practicableCount: number;
  readonly practice: PracticeSession | null;
  readonly onStartPractice: () => void;
  readonly onAdvancePractice: () => void;
  readonly onEndPractice: () => void;
}

const LEVEL_OPTIONS: readonly { id: DifficultyLevel | 'all'; label: string }[] = [
  { id: 'basic', label: 'Básico' },
  { id: 'intermediate', label: 'Intermediário' },
  { id: 'advanced', label: 'Avançado' },
  { id: 'all', label: 'Todos' },
];

function getQueueLabel(item: StudySessionItem): string {
  if (item.record?.manualStatus === 'review_later') {
    return 'Para lembrar (marcada) · não conta nas 5 novas';
  }
  if (item.queueType === 'weekly_review') {
    const stage = item.record?.stage ?? 1;
    return `Para lembrar · ${STAGE_LABELS[stage]} · não conta nas 5 novas`;
  }
  if (item.queueType === 'monthly_review') {
    return item.record?.stage === 5
      ? 'Para lembrar · Manutenção · não conta nas 5 novas'
      : 'Para lembrar · Revisão mensal (30d) · não conta nas 5 novas';
  }
  if (item.queueType === 'random_recall') {
    return 'Para lembrar (sorteio aleatório) · não conta nas 5 novas';
  }
  if (item.queueType === 'queued') {
    return 'Selecionada do dicionário';
  }
  return 'Nova palavra de hoje';
}

function checkTypedAnswer(
  userInput: string,
  expectedText: string,
): 'exact' | 'close' | 'wrong' {
  const cleanUser = normalizeText(userInput);
  if (!cleanUser) return 'wrong';

  const candidates = expectedText
    .split(/[,;/]/)
    .map((part) => normalizeText(part.replace(/\(.*?\)/g, '')))
    .filter(Boolean);

  for (const candidate of candidates) {
    if (cleanUser === candidate) return 'exact';
    if (
      cleanUser.length >= 3 &&
      (candidate.includes(cleanUser) || cleanUser.includes(candidate))
    ) {
      return 'close';
    }
  }
  return 'wrong';
}

export const StudyWorkspace: React.FC<StudyWorkspaceProps> = ({
  sessionQueue,
  metrics,
  preferences,
  strategy,
  todayIso,
  onSubmitReview,
  onMarkAsKnown,
  onToggleReviewLater,
  onStudyReviewLater,
  onReshuffleSession,
  onUpdatePreferences,
  onRequestExtraWords,
  onOpenDictionary,
  onOpenSettings,
  importanceByWordId,
  onSetWordImportance,
  practicableCount,
  practice,
  onStartPractice,
  onAdvancePractice,
  onEndPractice,
}) => {
  const currentItem = sessionQueue[0] ?? null;
  const practiceItem =
    practice && practice.index < practice.items.length
      ? practice.items[practice.index]
      : null;
  // ENR-R07: enriquecimento do card atual carregado sob demanda por nível
  const currentEnrichment = useWordEnrichment(currentItem?.entry ?? null);
  const currentSynonyms = useWordSynonyms(currentItem?.entry ?? null);
  const upcomingItems = sessionQueue.slice(1, 5);

  const [revealed, setRevealed] = useState(false);
  const [typedInput, setTypedInput] = useState('');
  const [typingVerdict, setTypingVerdict] = useState<'exact' | 'close' | 'wrong' | null>(
    null,
  );
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { speak: speakWithLoading, isLoading: isSpeechLoading } = useSpeechPlayback();
  const auth = useAuthState();

  const currentWordId = practice
    ? (practiceItem?.entry.id ?? null)
    : (currentItem?.entry.id ?? null);
  const currentImportance = currentItem
    ? importanceByWordId[currentItem.entry.id] ?? DEFAULT_WORD_IMPORTANCE
    : DEFAULT_WORD_IMPORTANCE;
  // STD-R05: "Revisar depois" cria registro com repetitions 0 — a palavra nunca
  // foi avaliada, então continua sendo card novo ("Não sabia") onde quer que
  // ela reapareça (fila manual ou revisão vencida)
  const isNewWordCard =
    currentItem !== null &&
    (currentItem.queueType === 'new_today' ||
      currentItem.record === null ||
      currentItem.record.repetitions === 0);

  const queueCounts = useMemo(() => {
    let newCount = 0;
    let recallCount = 0;
    for (const item of sessionQueue) {
      if (item.queueType === 'new_today') newCount += 1;
      else if (
        item.queueType === 'weekly_review' ||
        item.queueType === 'monthly_review' ||
        item.queueType === 'random_recall'
      ) {
        recallCount += 1;
      }
    }
    return { newCount, recallCount };
  }, [sessionQueue]);

  useEffect(() => {
    setRevealed(false);
    setTypedInput('');
    setTypingVerdict(null);
    const speakEntry = practice ? practiceItem?.entry : currentItem?.entry;
    if (
      speakEntry &&
      preferences.autoSpeak &&
      preferences.studyDirection === 'en-pt' &&
      speechService.isSupported
    ) {
      speechService.speakEnglish(speakEntry.en);
    }
    if (preferences.exerciseMode === 'typing') {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWordId, practice, preferences.autoSpeak, preferences.exerciseMode, preferences.studyDirection]);

  const previewSchedules = useMemo(() => {
    if (!currentItem) return null;
    return {
      forgot: strategy.computeNext(currentItem.record, 'forgot', todayIso),
      hard: strategy.computeNext(currentItem.record, 'hard', todayIso),
      good: strategy.computeNext(currentItem.record, 'good', todayIso),
      easy: strategy.computeNext(currentItem.record, 'easy', todayIso),
    };
  }, [currentItem, strategy, todayIso]);

  const handleGrade = (quality: RecallQuality) => {
    if (!currentItem || !previewSchedules) return;
    const outcome = previewSchedules[quality];
    const extraNote = isNewWordCard
      ? 'Contabilizada nas 5 novas de hoje.'
      : 'Revisão registrada (não conta nas 5 novas).';
    setLastFeedback(
      `"${currentItem.entry.en}" agendada para ${formatIntervalLabel(outcome.intervalDays)} (${formatShortDatePt(outcome.nextReviewDate)}). ${extraNote}`,
    );
    onSubmitReview(currentItem.entry.id, quality, currentItem.queueType);
  };

  const handleMarkAlreadyRemembered = () => {
    if (!currentItem) return;
    setLastFeedback(
      isNewWordCard
        ? `"${currentItem.entry.en}" marcada como já gravada na memória — dispensada das revisões e não conta nas 5 novas de hoje; outra palavra foi sorteada.`
        : `"${currentItem.entry.en}" marcada como já gravada na memória — removida das próximas revisões.`,
    );
    onMarkAsKnown(currentItem.entry.id, currentItem.queueType);
  };

  const handleDeferReviewLater = () => {
    if (!currentItem) return;
    setLastFeedback(
      `"${currentItem.entry.en}" salva em "Revisar depois" (não conta nas 5 novas de hoje).`,
    );
    onToggleReviewLater(currentItem.entry.id, 1);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!currentItem) return;
      const target = event.target as HTMLElement | null;
      const isTypingField =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';

      if (isTypingField) return;

      if (!revealed && event.code === 'Space') {
        event.preventDefault();
        setRevealed(true);
        if (preferences.studyDirection === 'pt-en' && preferences.autoSpeak) {
          speechService.speakEnglish(currentItem.entry.en);
        }
        return;
      }

      if (event.key === '1') handleGrade('forgot');
      else if (event.key === '2') handleGrade('hard');
      else if (event.key === '3') handleGrade('good');
      else if (event.key === '4') {
        if (isNewWordCard) handleMarkAlreadyRemembered();
        else handleGrade('easy');
      } else if (event.key === '5' && !isNewWordCard) {
        handleMarkAlreadyRemembered();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleTypingSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentItem || revealed) return;
    const expected =
      preferences.studyDirection === 'en-pt'
        ? currentItem.entry.pt
        : currentItem.entry.en;
    const verdict = checkTypedAnswer(typedInput, expected);
    setTypingVerdict(verdict);
    setRevealed(true);
    if (preferences.studyDirection === 'pt-en' && preferences.autoSpeak) {
      speechService.speakEnglish(currentItem.entry.en);
    }
  };

  const handleRevealClick = () => {
    setRevealed(true);
    if (
      currentItem &&
      preferences.studyDirection === 'pt-en' &&
      preferences.autoSpeak
    ) {
      speechService.speakEnglish(currentItem.entry.en);
    }
  };

  const dailyProgressPct = Math.min(
    100,
    Math.round((metrics.newStudiedToday / Math.max(1, metrics.dailyNewGoal)) * 100),
  );

  const activeStageIndex = currentItem
    ? currentItem.record === null
      ? 0
      : currentItem.record.stage <= 3
        ? 1
        : currentItem.record.stage === 4
          ? 2
          : 3
    : -1;

  // D19: os mesmos controles renderizam abertos no desktop e dentro do painel
  // dobrável no mobile (<sm), reduzindo a rolagem até a palavra
  const [controlsOpen, setControlsOpen] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.('(min-width: 640px)');
    if (!mq) return;
    const update = () => setControlsOpen(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const levelTabs = (
    <div
      role="group"
      aria-label="Nível de dificuldade das palavras novas"
      className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-200/70 p-1"
    >
          {LEVEL_OPTIONS.map((opt) => {
            const active = preferences.activeLevelFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdatePreferences({ activeLevelFilter: opt.id })}
                className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
    </div>
  );

  const modeTabs = (
    <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => onUpdatePreferences({ exerciseMode: 'flashcard' })}
                className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                  preferences.exerciseMode === 'flashcard'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Recordação ativa
              </button>
              <button
                type="button"
                onClick={() => onUpdatePreferences({ exerciseMode: 'typing' })}
                className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                  preferences.exerciseMode === 'typing'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Teste escrito
              </button>
    </div>
  );

  const actionLinks = (
    <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({
                    studyDirection:
                      preferences.studyDirection === 'en-pt' ? 'pt-en' : 'en-pt',
                  })
                }
                className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 transition-colors hover:text-[#0F4C81]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                {preferences.studyDirection === 'en-pt'
                  ? 'Inglês → Português'
                  : 'Português → Inglês'}
              </button>

              {sessionQueue.length > 0 && (
                <button
                  type="button"
                  onClick={onReshuffleSession}
                  className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 transition-colors hover:text-[#0F4C81]"
                >
                  <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                  Sortear outras
                </button>
              )}

              {/* PRC-R04: treino do dia sempre visível no card quando há palavra treinável */}
              {practicableCount > 0 && !practice && (
                <button
                  type="button"
                  onClick={onStartPractice}
                  className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 transition-colors hover:text-[#0F4C81]"
                >
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                  Treinar de novo
                </button>
              )}

              <span className="font-mono tabular-nums text-slate-500">
                {queueCounts.newCount} novas · {queueCounts.recallCount} p/ lembrar
              </span>
    </div>
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-4 flex flex-col gap-5 sm:mb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
            Sessão diária de vocabulário
          </h1>
          <p className="mt-1.5 hidden text-sm text-slate-600 sm:block">
            {metrics.dailyNewGoal} palavras novas sorteadas por dia intercaladas com
            termos para lembrar — palavras que você já sabia ou revisou não consomem
            suas {metrics.dailyNewGoal} novas.
          </p>
        </div>

      </div>

      {/* D19: mobile fecha os controles num summary; o details abre via matchMedia no
          sm+ (um só DOM, sem duplicação) */}
      <details
        open={controlsOpen}
        onToggle={(e) => setControlsOpen(e.currentTarget.open)}
        className="mb-5 rounded-lg border border-slate-200 bg-slate-50/70 sm:mb-6 sm:border-0 sm:bg-transparent"
      >
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-slate-700 marker:text-slate-400 sm:hidden">
          Opções de estudo
        </summary>
        <div className="flex flex-col gap-4 border-t border-slate-200 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:border-0 sm:p-0">
          {levelTabs}
          {modeTabs}
          {actionLinks}
        </div>
      </details>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          {practice ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 text-xs text-slate-500">
                <span className="font-medium text-[#0F4C81]">
                  Treino livre · não conta no progresso
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums text-slate-500">
                    {Math.min(practice.index + 1, practice.items.length)}/
                    {practice.items.length}
                  </span>
                  <button
                    type="button"
                    onClick={onEndPractice}
                    className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 transition-colors hover:text-[#0F4C81]"
                  >
                    Sair do treino
                  </button>
                </div>
              </div>

              {practiceItem ? (
                <>
                  <div className="mt-8 mb-8 border-b border-slate-100 pb-10">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                          {preferences.studyDirection === 'en-pt'
                            ? 'Inglês'
                            : 'Português'}
                        </p>
                        <h2
                          className={`font-display mt-2 font-semibold tracking-tight text-slate-900 [overflow-wrap:anywhere] ${
                            (preferences.studyDirection === 'en-pt'
                              ? practiceItem.entry.en
                              : practiceItem.entry.pt
                            ).length > 14
                              ? 'text-3xl sm:text-4xl'
                              : 'text-4xl sm:text-5xl'
                          }`}
                        >
                          {preferences.studyDirection === 'en-pt'
                            ? practiceItem.entry.en
                            : practiceItem.entry.pt}
                        </h2>
                        {preferences.studyDirection === 'en-pt' &&
                          preferences.showPronunciation && (
                            <p className="mt-2 font-mono text-sm text-[#0F4C81]/85 [overflow-wrap:anywhere]">
                              <span className="font-sans text-xs text-slate-500">
                                Como falar:{' '}
                              </span>
                              /
                              {getPortuguesePronunciation(
                                practiceItem.entry.en,
                              )}
                              /
                            </p>
                          )}
                      </div>

                      {speechService.isSupported &&
                        (preferences.studyDirection === 'en-pt' || revealed) && (
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                speakWithLoading(
                                  'practice-word',
                                  practiceItem.entry.en,
                                )
                              }
                              aria-label={`Ouvir pronúncia de ${practiceItem.entry.en}`}
                              aria-busy={isSpeechLoading('practice-word')}
                              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                            >
                              {isSpeechLoading('practice-word') ? (
                                <Loader2
                                  className="h-5 w-5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Volume2
                                  className="h-5 w-5"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                            {speechService.isBrowserSpeechSupported && (
                              <button
                                type="button"
                                onClick={() =>
                                  speakWithLoading(
                                    'practice-word-browser',
                                    practiceItem.entry.en,
                                    undefined,
                                    true,
                                  )
                                }
                                aria-label={`Ouvir ${practiceItem.entry.en} com a voz do navegador`}
                                title="Ouvir com a voz do navegador (não usa o servidor)"
                                aria-busy={isSpeechLoading(
                                  'practice-word-browser',
                                )}
                                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                              >
                                {isSpeechLoading('practice-word-browser') ? (
                                  <Loader2
                                    className="h-5 w-5 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Speech
                                    className="h-5 w-5"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            )}
                          </div>
                        )}
                    </div>
                  </div>

                  {/* PRC-R03: só revelar + avançar; nenhum controle que escreve progresso */}
                  {revealed ? (
                    <div className="mt-8 transition-opacity duration-150">
                      <p className="text-xs text-slate-500">
                        {preferences.studyDirection === 'en-pt'
                          ? 'Português'
                          : 'Inglês'}
                      </p>
                      <p className="mt-1 text-2xl font-semibold text-slate-900 [overflow-wrap:anywhere] sm:text-3xl">
                        {preferences.studyDirection === 'en-pt'
                          ? practiceItem.entry.pt
                          : practiceItem.entry.en}
                      </p>
                      {preferences.studyDirection === 'pt-en' &&
                        preferences.showPronunciation && (
                          <p className="mt-1.5 font-mono text-sm text-[#0F4C81]/85 [overflow-wrap:anywhere]">
                            <span className="font-sans text-xs text-slate-500">
                              Como falar:{' '}
                            </span>
                            /
                            {getPortuguesePronunciation(practiceItem.entry.en)}
                            /
                          </p>
                        )}

                      <div className="mt-6">
                        <button
                          type="button"
                          onClick={onAdvancePractice}
                          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-[#0F4C81] px-5 text-sm font-medium text-white whitespace-nowrap transition-colors duration-150 hover:bg-[#0B3B66]"
                        >
                          Próxima palavra
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-8">
                      <button
                        type="button"
                        onClick={() => setRevealed(true)}
                        className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 whitespace-nowrap transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        Revelar resposta
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="mt-8">
                  <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-900">
                    Treino concluído
                  </h2>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600">
                    Você repassou{' '}
                    <span className="font-mono font-medium tabular-nums text-slate-900">
                      {practice.items.length}
                    </span>{' '}
                    palavras — sem alterar estágios, revisões nem sequência.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={onStartPractice}
                      className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-[#0F4C81] px-5 text-sm font-medium text-white whitespace-nowrap transition-colors duration-150 hover:bg-[#0B3B66]"
                    >
                      <Repeat className="h-4 w-4" aria-hidden="true" />
                      Treinar de novo
                    </button>
                    <button
                      type="button"
                      onClick={onEndPractice}
                      className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-700 whitespace-nowrap transition-colors duration-150 hover:border-slate-400 hover:text-slate-900"
                    >
                      Voltar ao estudo
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : currentItem && previewSchedules ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-medium ${
                      currentItem.record?.manualStatus === 'review_later' ||
                      currentItem.queueType === 'monthly_review'
                        ? 'text-amber-700'
                        : currentItem.queueType === 'weekly_review' ||
                            currentItem.queueType === 'random_recall'
                          ? 'text-[#0F4C81]'
                          : 'text-emerald-700'
                    }`}
                  >
                    {getQueueLabel(currentItem)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {DIFFICULTY_LABELS[currentItem.entry.level]} (
                    {DIFFICULTY_CEFR[currentItem.entry.level]})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{currentItem.entry.pos.map((p) => POS_LABELS[p]).join(', ')}</span>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <ImportanceSelector
                    value={currentImportance}
                    onChange={(importance) => onSetWordImportance(currentItem.entry.id, importance)}
                    label="Importância"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleMarkAlreadyRemembered}
                      title="Marcar como já aprendida (não conta nas 5 novas de hoje)"
                      className="inline-flex h-10 cursor-pointer sm:h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:border-emerald-600 hover:text-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Já aprendi
                    </button>
                    <button
                      type="button"
                      onClick={handleDeferReviewLater}
                      className="inline-flex h-10 cursor-pointer sm:h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:border-amber-600 hover:text-amber-700"
                    >
                      <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                      Revisar depois
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-8 mb-8 border-b border-slate-100 pb-10">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      {preferences.studyDirection === 'en-pt'
                        ? 'Inglês'
                        : 'Português'}
                    </p>
                    <h2
                      className={`font-display mt-2 font-semibold tracking-tight text-slate-900 [overflow-wrap:anywhere] ${
                        (preferences.studyDirection === 'en-pt'
                          ? currentItem.entry.en
                          : currentItem.entry.pt
                        ).length > 14
                          ? 'text-3xl sm:text-4xl'
                          : 'text-4xl sm:text-5xl'
                      }`}
                    >
                      {preferences.studyDirection === 'en-pt'
                        ? currentItem.entry.en
                        : currentItem.entry.pt}
                    </h2>
                    {/* LEX-R08: transcrição figurada só aparece com showPronunciation ativo */}
                    {preferences.studyDirection === 'en-pt' &&
                      preferences.showPronunciation && (
                        <p className="mt-2 font-mono text-sm text-[#0F4C81]/85 [overflow-wrap:anywhere]">
                          <span className="font-sans text-xs text-slate-500">
                            Como falar:{' '}
                          </span>
                          /{getPortuguesePronunciation(currentItem.entry.en)}/
                        </p>
                      )}
                  </div>

                  {speechService.isSupported &&
                    (preferences.studyDirection === 'en-pt' || revealed) && (
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => speakWithLoading('current-word', currentItem.entry.en)}
                          aria-label={`Ouvir pronúncia de ${currentItem.entry.en}`}
                          aria-busy={isSpeechLoading('current-word')}
                          className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                        >
                          {isSpeechLoading('current-word') ? (
                            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Volume2 className="h-5 w-5" aria-hidden="true" />
                          )}
                        </button>
                        {/* AUD-R13: botão TTS fala direto pela Web Speech do navegador, sem servidor */}
                        {speechService.isBrowserSpeechSupported && (
                          <button
                            type="button"
                            onClick={() => speakWithLoading('current-word-browser', currentItem.entry.en, undefined, true)}
                            aria-label={`Ouvir ${currentItem.entry.en} com a voz do navegador`}
                            title="Ouvir com a voz do navegador (não usa o servidor)"
                            aria-busy={isSpeechLoading('current-word-browser')}
                            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                          >
                            {isSpeechLoading('current-word-browser') ? (
                              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Speech className="h-5 w-5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                        {/* AUT-R06: deslogado, aviso discreto de que o login libera a voz neural */}
                        {!auth.authenticated && !auth.loading && (
                          <button
                            type="button"
                            onClick={onOpenSettings}
                            aria-label="Fazer login para liberar a voz neural"
                            title="Voz neural exige login — entre com Google nos Ajustes"
                            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-dashed border-slate-300 text-slate-400 transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                          >
                            <Lock className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                </div>

                {/* ENR-R02: definição + 3 frases logo após a palavra; oculto em pt-en não revelado para não expor a resposta */}
                {currentEnrichment &&
                  (preferences.studyDirection === 'en-pt' || revealed) && (
                    <WordEnrichment
                      key={currentItem.entry.id}
                      enrichment={currentEnrichment}
                      synonyms={currentSynonyms}
                    />
                  )}
                {!currentEnrichment &&
                  currentSynonyms &&
                  currentSynonyms.length > 0 &&
                  (preferences.studyDirection === 'en-pt' || revealed) && (
                    <WordSynonyms key={currentItem.entry.id} synonyms={currentSynonyms} />
                  )}

                {preferences.exerciseMode === 'typing' && !revealed && (
                  <form onSubmit={handleTypingSubmit} className="mt-6">
                    <label
                      htmlFor="typing-answer"
                      className="block text-xs font-medium text-slate-600"
                    >
                      {preferences.studyDirection === 'en-pt'
                        ? 'Digite a tradução em português'
                        : 'Digite a palavra em inglês'}
                    </label>
                    <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                      <input
                        ref={inputRef}
                        id="typing-answer"
                        type="text"
                        value={typedInput}
                        onChange={(e) => setTypedInput(e.target.value)}
                        placeholder="Sua resposta..."
                        autoComplete="off"
                        className="h-11 flex-1 rounded-lg border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#0F4C81] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="h-11 cursor-pointer rounded-lg bg-[#0F4C81] px-5 text-sm font-medium text-white whitespace-nowrap transition-colors duration-150 hover:bg-[#0B3B66]"
                      >
                        Conferir
                      </button>
                    </div>
                  </form>
                )}

                {revealed ? (
                  <div className="mt-8 transition-opacity duration-150">
                    {typingVerdict && (
                      <div
                        className={`mb-4 flex items-center gap-2 text-sm font-medium ${
                          typingVerdict === 'exact'
                            ? 'text-emerald-700'
                            : typingVerdict === 'close'
                              ? 'text-[#0F4C81]'
                              : 'text-red-700'
                        }`}
                      >
                        {typingVerdict === 'wrong' ? (
                          <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {typingVerdict === 'exact'
                            ? 'Resposta exata.'
                            : typingVerdict === 'close'
                              ? `Boa aproximação ("${typedInput.trim()}").`
                              : typedInput.trim()
                                ? `Você digitou "${typedInput.trim()}". Revise a resposta correta abaixo.`
                                : 'Resposta revelada para revisão.'}
                        </span>
                      </div>
                    )}

                    <p className="text-xs text-slate-500">
                      {preferences.studyDirection === 'en-pt'
                        ? 'Português'
                        : 'Inglês'}
                    </p>
                    <p className="mt-1 text-2xl font-semibold text-slate-900 [overflow-wrap:anywhere] sm:text-3xl">
                      {preferences.studyDirection === 'en-pt'
                        ? currentItem.entry.pt
                        : currentItem.entry.en}
                    </p>
                    {preferences.studyDirection === 'pt-en' &&
                      preferences.showPronunciation && (
                        <p className="mt-1.5 font-mono text-sm text-[#0F4C81]/85 [overflow-wrap:anywhere]">
                          <span className="font-sans text-xs text-slate-500">
                            Como falar:{' '}
                          </span>
                          /{getPortuguesePronunciation(currentItem.entry.en)}/
                        </p>
                      )}

                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>
                        {currentItem.record && currentItem.record.repetitions > 0
                          ? `Estudada desde ${formatShortDatePt(currentItem.record.firstStudiedDate)}`
                          : 'Primeira exposição ao termo'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {currentItem.record && currentItem.record.repetitions > 0
                          ? `Revisões: ${currentItem.record.repetitions}×`
                          : 'Se já estava gravada na memória, escolha "Já sabia" para não consumir suas 5 novas'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={handleRevealClick}
                      className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 whitespace-nowrap transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      Revelar tradução
                    </button>
                    <span className="hidden text-xs text-slate-400 sm:inline">
                      Atalho: barra de espaço
                    </span>
                  </div>
                )}
              </div>

              {isNewWordCard ? (
                <div>
                  <p className="mb-4 text-xs font-medium text-slate-600">
                    Avalie esta palavra nova (atalhos 1 a 4):
                  </p>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => handleGrade('forgot')}
                      className="flex min-h-[68px] cursor-pointer flex-col items-start justify-center rounded-lg border border-red-200 bg-red-50/40 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600"
                    >
                      <span className="text-sm font-semibold text-red-800">
                        1. Não sabia
                      </span>
                      <span className="mt-0.5 font-mono text-xs tabular-nums text-red-700/80">
                        Rever em 1 dia
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleGrade('hard')}
                      className="flex min-h-[68px] cursor-pointer flex-col items-start justify-center rounded-lg border border-amber-200 bg-amber-50/40 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-amber-600"
                    >
                      <span className="text-sm font-semibold text-amber-900">
                        2. Difícil
                      </span>
                      <span className="mt-0.5 font-mono text-xs tabular-nums text-amber-800/80">
                        Rever em 1 dia
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleGrade('good')}
                      className="flex min-h-[68px] cursor-pointer flex-col items-start justify-center rounded-lg border border-[#0F4C81]/30 bg-[#0F4C81]/5 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-[#0F4C81]/10 focus-visible:outline-2 focus-visible:outline-[#0F4C81]"
                    >
                      <span className="text-sm font-semibold text-[#0F4C81]">
                        3. Estudar agora
                      </span>
                      <span className="mt-0.5 font-mono text-xs tabular-nums text-[#0F4C81]/80">
                        Ciclo 1d → 3d → 7d
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleMarkAlreadyRemembered}
                      title="Já estava gravada na memória — não entra nas revisões nem conta nas 5 novas de hoje"
                      className="flex min-h-[68px] cursor-pointer flex-col items-start justify-center rounded-lg border border-emerald-200 bg-emerald-50/40 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600"
                    >
                      <span className="text-sm font-semibold text-emerald-800">
                        4. Já sabia
                      </span>
                      <span className="mt-0.5 text-xs leading-tight text-emerald-700/85">
                        Gravada na memória
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="mb-4 text-xs font-medium text-slate-600">
                    Como foi sua memória agora? (não conta nas 5 novas · atalhos 1 a 5)
                  </p>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                    <button
                      type="button"
                      onClick={() => handleGrade('forgot')}
                      className="flex min-h-[68px] cursor-pointer flex-col items-start justify-center rounded-lg border border-red-200 bg-red-50/40 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600"
                    >
                      <span className="text-sm font-semibold text-red-800">
                        1. Esqueci
                      </span>
                      <span className="mt-0.5 font-mono text-xs tabular-nums text-red-700/80">
                        {formatIntervalLabel(previewSchedules.forgot.intervalDays)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleGrade('hard')}
                      className="flex min-h-[68px] cursor-pointer flex-col items-start justify-center rounded-lg border border-amber-200 bg-amber-50/40 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-amber-600"
                    >
                      <span className="text-sm font-semibold text-amber-900">
                        2. Difícil
                      </span>
                      <span className="mt-0.5 font-mono text-xs tabular-nums text-amber-800/80">
                        {formatIntervalLabel(previewSchedules.hard.intervalDays)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleGrade('good')}
                      className="flex min-h-[68px] cursor-pointer flex-col items-start justify-center rounded-lg border border-[#0F4C81]/30 bg-[#0F4C81]/5 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-[#0F4C81]/10 focus-visible:outline-2 focus-visible:outline-[#0F4C81]"
                    >
                      <span className="text-sm font-semibold text-[#0F4C81]">
                        3. Lembrei
                      </span>
                      <span className="mt-0.5 font-mono text-xs tabular-nums text-[#0F4C81]/80">
                        {formatIntervalLabel(previewSchedules.good.intervalDays)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleGrade('easy')}
                      className="flex min-h-[68px] cursor-pointer flex-col items-start justify-center rounded-lg border border-emerald-200 bg-emerald-50/40 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600"
                    >
                      <span className="text-sm font-semibold text-emerald-800">
                        4. Fácil
                      </span>
                      <span className="mt-0.5 font-mono text-xs tabular-nums text-emerald-700/80">
                        {formatIntervalLabel(previewSchedules.easy.intervalDays)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleMarkAlreadyRemembered}
                      title="Já estava gravada na memória — encerra as revisões desta palavra"
                      className="col-span-2 flex min-h-[68px] cursor-pointer flex-col items-start justify-center rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-left transition-colors duration-150 hover:border-emerald-600 hover:bg-emerald-50/50 focus-visible:outline-2 focus-visible:outline-emerald-600 sm:col-span-1"
                    >
                      <span className="text-sm font-semibold text-slate-900">
                        5. Já sabia
                      </span>
                      <span className="mt-0.5 text-xs leading-tight text-slate-600">
                        Gravada na memória
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-10">
              <p className="text-xs font-medium text-emerald-700">
                Meta do dia concluída
              </p>
              <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-slate-900">
                Todas as palavras e revisões de hoje foram feitas
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600">
                Você estudou{' '}
                <span className="font-mono font-medium tabular-nums text-slate-900">
                  {metrics.newStudiedToday}
                </span>{' '}
                palavras novas e revisou{' '}
                <span className="font-mono font-medium tabular-nums text-slate-900">
                  {metrics.reviewsToday}
                </span>{' '}
                termos para lembrar hoje. Suas palavras novas retornarão em 24h para
                iniciar o ciclo de fixação semanal.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {/* PRC-R04: treino do dia também na tela de conclusão */}
                {practicableCount > 0 && (
                  <button
                    type="button"
                    onClick={onStartPractice}
                    className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-[#0F4C81] bg-white px-5 text-sm font-medium text-[#0F4C81] whitespace-nowrap transition-colors duration-150 hover:bg-[#0F4C81]/5"
                  >
                    <Repeat className="h-4 w-4" aria-hidden="true" />
                    Treinar de novo ({practicableCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRequestExtraWords(5)}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-[#0F4C81] px-5 text-sm font-medium text-white whitespace-nowrap transition-colors duration-150 hover:bg-[#0B3B66]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Estudar +5 palavras extras
                </button>
                {metrics.reviewLaterCount > 0 && (
                  <button
                    type="button"
                    onClick={onStudyReviewLater}
                    className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/50 px-5 text-sm font-medium text-amber-900 transition-colors hover:bg-amber-50"
                  >
                    <Bookmark className="h-4 w-4" aria-hidden="true" />
                    Revisar marcadas ({metrics.reviewLaterCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenDictionary}
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-700 whitespace-nowrap transition-colors duration-150 hover:border-slate-400 hover:text-slate-900"
                >
                  Escolher no dicionário
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {lastFeedback && (
            <p className="mt-4 text-xs text-slate-500" role="status">
              {lastFeedback}
            </p>
          )}
        </div>

        <aside className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-4">
          <h3 className="text-sm font-semibold text-slate-900">Resumo de hoje</h3>

          <div className="mt-5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-600">Palavras novas hoje</span>
              <span className="font-mono font-medium tabular-nums text-slate-900">
                {metrics.newStudiedToday} / {metrics.dailyNewGoal}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#0F4C81] transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${dailyProgressPct / 100})` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Revisões feitas hoje:{' '}
              <span className="font-mono tabular-nums text-slate-700">
                {metrics.reviewsToday}
              </span>{' '}
              (não descontam das {metrics.dailyNewGoal} novas)
            </p>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 border-t border-slate-100 pt-6 text-xs">
            <div>
              <dt className="text-slate-500">Ciclo semanal (pendentes)</dt>
              <dd className="mt-1 font-mono text-lg font-medium tabular-nums text-slate-900">
                {metrics.dueWeeklyCount}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Revisão mensal (pendentes)</dt>
              <dd className="mt-1 font-mono text-lg font-medium tabular-nums text-slate-900">
                {metrics.dueMonthlyCount}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Aprendidas / Fixadas</dt>
              <dd className="mt-1 font-mono text-lg font-medium tabular-nums text-emerald-700">
                {metrics.masteredCount}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Revisar depois</dt>
              <dd className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-lg font-medium tabular-nums text-amber-700">
                  {metrics.reviewLaterCount}
                </span>
                {metrics.reviewLaterCount > 0 && (
                  <button
                    type="button"
                    onClick={onStudyReviewLater}
                    className="cursor-pointer text-xs font-medium text-[#0F4C81] hover:underline"
                  >
                    Abrir
                  </button>
                )}
              </dd>
            </div>
          </dl>

          <div className="mt-8 border-t border-slate-100 pt-6">
            <h4 className="text-xs font-semibold text-slate-900">
              Método de retenção
            </h4>
            <ol className="mt-4 space-y-3 text-xs">
              {[
                {
                  idx: 0,
                  title: '01. Dia 0 · Estudo inicial',
                  desc: '5 novas aleatórias (já lembradas não contam)',
                },
                {
                  idx: 1,
                  title: '02. Semana 1 · 1d → 3d → 7d',
                  desc: 'Repetição intercalada na 1ª semana',
                },
                {
                  idx: 2,
                  title: '03. Dia 30 · Revisão mensal',
                  desc: 'Verificação de retenção de longo prazo',
                },
                {
                  idx: 3,
                  title: '04. Aprendida · Manutenção',
                  desc: 'Fixadas no vocabulário permanente',
                },
              ].map((step) => {
                const isCurrent = activeStageIndex === step.idx;
                return (
                  <li
                    key={step.idx}
                    className={`rounded-lg px-3 py-2.5 transition-colors ${
                      isCurrent ? 'bg-[#0F4C81]/8 text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    <p
                      className={`font-medium ${
                        isCurrent ? 'text-[#0F4C81]' : 'text-slate-800'
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-slate-500">{step.desc}</p>
                  </li>
                );
              })}
            </ol>
          </div>

          {upcomingItems.length > 0 && (
            <div className="mt-8 border-t border-slate-100 pt-6">
              <h4 className="text-xs font-semibold text-slate-900">
                Próximas na fila (embaralhada)
              </h4>
              <ul className="mt-3 divide-y divide-slate-100 text-xs">
                {upcomingItems.map((item) => (
                  <li
                    key={item.entry.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <span className="font-medium text-slate-800 truncate">
                      {preferences.studyDirection === 'en-pt'
                        ? item.entry.en
                        : item.entry.pt}
                    </span>
                    <span className="shrink-0 text-slate-400">
                      {item.record?.manualStatus === 'review_later'
                        ? 'Revisar depois'
                        : item.queueType === 'weekly_review'
                          ? 'Semanal'
                          : item.queueType === 'monthly_review'
                            ? 'Mensal'
                            : item.queueType === 'random_recall'
                              ? 'Para lembrar'
                              : `Nova · ${DIFFICULTY_LABELS[item.entry.level]}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
};
