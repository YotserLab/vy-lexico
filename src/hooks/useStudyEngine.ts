import { useCallback, useEffect, useMemo, useState } from 'react';
import { dictionaryCatalog, IDictionaryCatalog } from '../data/dictionaryCatalog';
import {
  DEFAULT_WORD_IMPORTANCE,
  DictionaryEntry,
  DifficultyLevel,
  RecallQuality,
  StudyPreferences,
  StudySessionItem,
  StudyStoreSnapshot,
  WordImportanceLevel,
  WordMemoryRecord,
} from '../domain/types';
import { createDemoSnapshot } from '../repositories/mockSeedData';
import {
  createEmptySnapshot,
  IAsyncStudyProgressRepository,
  SqliteEngineInfo,
  studyProgressRepository,
} from '../repositories/studyProgressRepository';
import { addDaysIso, diffDaysIso, getTodayIso } from '../services/dateUtils';
import {
  buildRandomizedSessionQueue,
  stableShuffleByKey,
} from '../services/sessionBuilder';
import {
  defaultRetentionStrategy,
  ISpacedRepetitionStrategy,
} from '../services/spacedRepetitionStrategy';
import { speechService } from '../services/speechService';
import {
  getDriveSyncStatus,
  isDriveSyncEnabled,
  markLocalWrite,
  pullIfNewer,
  pushNow,
  pushSnapshot,
} from '../services/driveSync';
import { mergeSnapshots } from '../services/snapshotMerge';
import { normalizeSnapshot } from '../repositories/studyProgressRepository';

export interface LevelProgressSummary {
  readonly level: DifficultyLevel;
  readonly total: number;
  readonly studied: number;
  readonly weekly: number;
  readonly monthly: number;
  readonly mastered: number;
}

export interface ForecastDay {
  readonly date: string;
  readonly dayOffset: number;
  readonly weeklyCount: number;
  readonly monthlyCount: number;
  readonly total: number;
}

export interface StudyMetrics {
  readonly totalCatalog: number;
  readonly totalStudied: number;
  readonly weeklyCount: number;
  readonly monthlyCount: number;
  readonly masteredCount: number;
  readonly learnedManualCount: number;
  readonly reviewLaterCount: number;
  readonly dueWeeklyCount: number;
  readonly dueMonthlyCount: number;
  readonly newStudiedToday: number;
  readonly reviewsToday: number;
  readonly dailyNewGoal: number;
  readonly streakDays: number;
  readonly byLevel: Record<DifficultyLevel, LevelProgressSummary>;
  readonly forecastNext30Days: readonly ForecastDay[];
}

export interface PracticeRoundItem {
  readonly entry: DictionaryEntry;
  readonly record: WordMemoryRecord | null;
}

export interface PracticeSession {
  readonly items: readonly PracticeRoundItem[];
  readonly index: number;
  readonly round: number;
}

export interface UseStudyEngineDeps {
  readonly catalog?: IDictionaryCatalog;
  readonly repository?: IAsyncStudyProgressRepository;
  readonly strategy?: ISpacedRepetitionStrategy;
}

export function useStudyEngine(deps: UseStudyEngineDeps = {}) {
  const catalog = deps.catalog ?? dictionaryCatalog;
  const repository = deps.repository ?? studyProgressRepository;
  const strategy = deps.strategy ?? defaultRetentionStrategy;

  const [todayIso] = useState<string>(() => getTodayIso());
  const [snapshot, setSnapshot] = useState<StudyStoreSnapshot>(() =>
    createEmptySnapshot(),
  );
  const [isReady, setIsReady] = useState<boolean>(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [extraNewAllowance, setExtraNewAllowance] = useState<number>(0);
  const [sessionSeed, setSessionSeed] = useState<number>(() =>
    Math.floor(Math.random() * 100000),
  );
  const [completedRecallIdsToday, setCompletedRecallIdsToday] = useState<
    Set<string>
  >(() => new Set());
  const [importancePinnedItem, setImportancePinnedItem] =
    useState<StudySessionItem | null>(null);
  const [practice, setPractice] = useState<PracticeSession | null>(null);
  const [practiceRoundCount, setPracticeRoundCount] = useState(0);

  const [engineInfo, setEngineInfo] = useState<SqliteEngineInfo>({
    engine: 'sqlite-wasm',
    byteLength: 0,
    wordMemoryRows: 0,
    dailyLogRows: 0,
  });

  useEffect(() => {
    let active = true;
    repository
      .init()
      .then(async (loaded) => {
        if (!active) return;
        // SYN-R03/R10: sync ativa → snapshot remoto mais novo mescla com o local
        let effective = loaded;
        if (isDriveSyncEnabled()) {
          const remote = await pullIfNewer();
          if (remote && active) {
            const merged = mergeSnapshots(
              loaded,
              normalizeSnapshot(remote),
              getDriveSyncStatus().primary,
            );
            effective = await repository.importJson(JSON.stringify(merged));
            markLocalWrite();
            void pushNow(effective);
          }
        }
        if (!active) return;
        setSnapshot(effective);
        setEngineInfo(repository.getEngineInfo());
        setIsReady(true);
      })
      .catch((err) => {
        if (!active) return;
        setInitError(
          err instanceof Error
            ? err.message
            : 'Falha ao inicializar banco SQLite Wasm.',
        );
        setIsReady(true);
      });
    return () => {
      active = false;
    };
  }, [repository]);

  useEffect(() => {
    speechService.configure({
      provider: snapshot.preferences.ttsProvider,
      voice: snapshot.preferences.ttsVoice,
      rate: snapshot.preferences.ttsRate,
    });
  }, [
    snapshot.preferences.ttsProvider,
    snapshot.preferences.ttsVoice,
    snapshot.preferences.ttsRate,
  ]);

  const persist = useCallback(
    (next: StudyStoreSnapshot) => {
      setSnapshot(next);
      void repository.save(next).then(() => {
        setEngineInfo(repository.getEngineInfo());
        // SYN-R02: gravação local carimba e dispara o push debounced pro Drive
        markLocalWrite();
        pushSnapshot(next);
      });
    },
    [repository],
  );

  const baseSessionQueue = useMemo<readonly StudySessionItem[]>(() => {
    return buildRandomizedSessionQueue({
      catalog,
      snapshot,
      strategy,
      todayIso,
      extraNewAllowance,
      sessionSeed,
      completedRecallIdsToday,
    });
  }, [
    catalog,
    completedRecallIdsToday,
    extraNewAllowance,
    sessionSeed,
    snapshot,
    strategy,
    todayIso,
  ]);

  const releaseImportancePin = useCallback((wordId?: string) => {
    setImportancePinnedItem((current) => {
      if (current === null) return current;
      if (wordId === undefined || current.entry.id === wordId) return null;
      return current;
    });
  }, []);

  // IMP-R05: mantém o card ativo estável ao mudar importância, sem bloquear avanço após resposta/remoção
  const sessionQueue = useMemo<readonly StudySessionItem[]>(() => {
    if (!importancePinnedItem) return baseSessionQueue;
    const pinnedIndex = baseSessionQueue.findIndex(
      (item) => item.entry.id === importancePinnedItem.entry.id,
    );
    if (pinnedIndex === 0) return baseSessionQueue;
    if (pinnedIndex === -1) {
      const replacementIndex = baseSessionQueue.reduce(
        (latest, item, index) =>
          item.queueType === importancePinnedItem.queueType ? index : latest,
        -1,
      );
      const withoutReplacement =
        replacementIndex === -1
          ? baseSessionQueue
          : baseSessionQueue.filter((_, index) => index !== replacementIndex);
      return [importancePinnedItem, ...withoutReplacement];
    }
    const pinnedItem = baseSessionQueue[pinnedIndex];
    return [
      pinnedItem,
      ...baseSessionQueue.slice(0, pinnedIndex),
      ...baseSessionQueue.slice(pinnedIndex + 1),
    ];
  }, [baseSessionQueue, importancePinnedItem]);

  // PRC-R01: treináveis do dia = fila pendente ∪ registros tocados hoje (sobrevive a reload e sync)
  const practicableItems = useMemo<readonly PracticeRoundItem[]>(() => {
    const items = new Map<string, PracticeRoundItem>();
    for (const item of sessionQueue) {
      items.set(item.entry.id, { entry: item.entry, record: item.record });
    }
    for (const record of Object.values(snapshot.records)) {
      if (record.lastReviewedDate !== todayIso || items.has(record.wordId))
        continue;
      const entry = catalog.getById(record.wordId);
      if (entry) items.set(record.wordId, { entry, record });
    }
    return [...items.values()];
  }, [sessionQueue, snapshot.records, catalog, todayIso]);

  const startPractice = useCallback(() => {
    if (practicableItems.length === 0) return;
    const round = practiceRoundCount + 1;
    setPracticeRoundCount(round);
    // PRC-R01: seed estável por data+nº da rodada
    setPractice({
      items: stableShuffleByKey(
        practicableItems,
        `${todayIso}:practice:${round}`,
        (item) => item.entry.id,
      ),
      index: 0,
      round,
    });
  }, [practicableItems, practiceRoundCount, todayIso]);

  // PRC-R02: avançar no treino só mexe em estado React — nada persiste
  const advancePractice = useCallback(() => {
    setPractice((current) =>
      current
        ? {
            ...current,
            index: Math.min(current.index + 1, current.items.length),
          }
        : current,
    );
  }, []);

  const endPractice = useCallback(() => setPractice(null), []);

  const metrics = useMemo<StudyMetrics>(() => {
    const byLevel: Record<DifficultyLevel, LevelProgressSummary> = {
      basic: {
        level: 'basic',
        total: catalog.stats.byLevel.basic,
        studied: 0,
        weekly: 0,
        monthly: 0,
        mastered: 0,
      },
      intermediate: {
        level: 'intermediate',
        total: catalog.stats.byLevel.intermediate,
        studied: 0,
        weekly: 0,
        monthly: 0,
        mastered: 0,
      },
      advanced: {
        level: 'advanced',
        total: catalog.stats.byLevel.advanced,
        studied: 0,
        weekly: 0,
        monthly: 0,
        mastered: 0,
      },
    };

    let totalStudied = 0;
    let weeklyCount = 0;
    let monthlyCount = 0;
    let masteredCount = 0;
    let learnedManualCount = 0;
    let reviewLaterCount = 0;
    let dueWeeklyCount = 0;
    let dueMonthlyCount = 0;

    const forecastMap = new Map<string, { weekly: number; monthly: number }>();
    for (let offset = 0; offset < 30; offset++) {
      forecastMap.set(addDaysIso(todayIso, offset), { weekly: 0, monthly: 0 });
    }

    for (const record of Object.values(snapshot.records)) {
      const entry = catalog.getById(record.wordId);
      if (!entry) continue;

      totalStudied += 1;
      if (record.manualStatus === 'learned') learnedManualCount += 1;
      if (record.manualStatus === 'review_later') reviewLaterCount += 1;

      const phase = strategy.classifyPhase(record);
      const due = strategy.isDue(record, todayIso);
      const levelBucket = byLevel[entry.level];

      byLevel[entry.level] = {
        ...levelBucket,
        studied: levelBucket.studied + 1,
        weekly: levelBucket.weekly + (phase === 'weekly' ? 1 : 0),
        monthly: levelBucket.monthly + (phase === 'monthly' ? 1 : 0),
        mastered: levelBucket.mastered + (phase === 'mastered' ? 1 : 0),
      };

      if (phase === 'weekly') {
        weeklyCount += 1;
        if (due) dueWeeklyCount += 1;
      } else if (phase === 'monthly') {
        monthlyCount += 1;
        if (due) dueMonthlyCount += 1;
      } else if (phase === 'mastered') {
        masteredCount += 1;
        if (due) dueMonthlyCount += 1;
      }

      if (record.manualStatus !== 'learned') {
        const delta = diffDaysIso(todayIso, record.nextReviewDate);
        const bucketDate = delta <= 0 ? todayIso : record.nextReviewDate;
        const bucket = forecastMap.get(bucketDate);
        if (bucket) {
          if (phase === 'weekly') bucket.weekly += 1;
          else bucket.monthly += 1;
        }
      }
    }

    const forecastNext30Days: ForecastDay[] = [];
    for (let offset = 0; offset < 30; offset++) {
      const date = addDaysIso(todayIso, offset);
      const counts = forecastMap.get(date) ?? { weekly: 0, monthly: 0 };
      forecastNext30Days.push({
        date,
        dayOffset: offset,
        weeklyCount: counts.weekly,
        monthlyCount: counts.monthly,
        total: counts.weekly + counts.monthly,
      });
    }

    const todayLog = snapshot.dailyLogs[todayIso];

    return {
      totalCatalog: catalog.stats.total,
      totalStudied,
      weeklyCount,
      monthlyCount,
      masteredCount,
      learnedManualCount,
      reviewLaterCount,
      dueWeeklyCount,
      dueMonthlyCount,
      newStudiedToday: todayLog?.newWordsStudied ?? 0,
      reviewsToday: todayLog?.reviewsCompleted ?? 0,
      dailyNewGoal: snapshot.preferences.dailyNewGoal,
      streakDays: snapshot.streakDays,
      byLevel,
      forecastNext30Days,
    };
  }, [catalog, snapshot, strategy, todayIso]);

  const submitReview = useCallback(
    (
      wordId: string,
      quality: RecallQuality,
      queueType?: StudySessionItem['queueType'],
    ) => {
      releaseImportancePin(wordId);
      const existing = snapshot.records[wordId] ?? null;
      const isNewWord = existing === null || existing.repetitions === 0;
      const isCorrect = quality !== 'forgot';

      let updatedRecord: WordMemoryRecord = strategy.applyReview(
        wordId,
        existing,
        quality,
        todayIso,
      );

      // STD-R09: reforço correto preserva stage/data mais distantes
      // Se foi um reforço aleatório antecipado e o usuário lembrou,
      // preserva a data mais distante para não encurtar uma revisão mensal já conquistada.
      if (
        queueType === 'random_recall' &&
        existing &&
        quality !== 'forgot' &&
        existing.nextReviewDate > updatedRecord.nextReviewDate
      ) {
        updatedRecord = {
          ...updatedRecord,
          stage: existing.stage,
          intervalDays: existing.intervalDays,
          nextReviewDate: existing.nextReviewDate,
        };
      }

      if (queueType === 'random_recall') {
        setCompletedRecallIdsToday((prev) => {
          const nextSet = new Set(prev);
          nextSet.add(wordId);
          return nextSet;
        });
      }

      const prevLog = snapshot.dailyLogs[todayIso] ?? {
        date: todayIso,
        newWordsStudied: 0,
        reviewsCompleted: 0,
        correctCount: 0,
      };

      // STD-R08: revisões nunca consomem a cota de palavras novas
      // Regra fundamental: palavras de revisão ("para lembrar") NUNCA contam
      // na cota das 5 palavras novas do dia.
      const countsAsNewWord =
        isNewWord &&
        queueType !== 'weekly_review' &&
        queueType !== 'monthly_review' &&
        queueType !== 'random_recall';

      const nextLog = {
        date: todayIso,
        newWordsStudied: prevLog.newWordsStudied + (countsAsNewWord ? 1 : 0),
        reviewsCompleted: prevLog.reviewsCompleted + (countsAsNewWord ? 0 : 1),
        correctCount: prevLog.correctCount + (isCorrect ? 1 : 0),
      };

      // STD-R11: streak incrementa em dias consecutivos e reinicia após gap >1 dia
      let nextStreak = snapshot.streakDays;
      if (snapshot.lastStudyDate === null) {
        nextStreak = 1;
      } else if (snapshot.lastStudyDate === todayIso) {
        nextStreak = Math.max(1, snapshot.streakDays);
      } else {
        const gap = diffDaysIso(snapshot.lastStudyDate, todayIso);
        nextStreak = gap === 1 ? snapshot.streakDays + 1 : 1;
      }

      persist({
        ...snapshot,
        records: {
          ...snapshot.records,
          [wordId]: updatedRecord,
        },
        dailyLogs: {
          ...snapshot.dailyLogs,
          [todayIso]: nextLog,
        },
        queuedWordIds: snapshot.queuedWordIds.filter((id) => id !== wordId),
        streakDays: nextStreak,
        lastStudyDate: todayIso,
      });
    },
    [persist, releaseImportancePin, snapshot, strategy, todayIso],
  );

  /**
   * Marca uma palavra como aprendida (já conhecida).
   * Não incrementa `newWordsStudied`, preservando integralmente a cota de 5 palavras novas do dia.
   */
  const toggleLearned = useCallback(
    (wordId: string) => {
      releaseImportancePin(wordId);
      const existing = snapshot.records[wordId] ?? null;
      const nextRecords = { ...snapshot.records };

      if (existing?.manualStatus === 'learned') {
        if (existing.repetitions <= 1 && existing.firstStudiedDate === todayIso) {
          delete nextRecords[wordId];
        } else {
          nextRecords[wordId] = {
            ...existing,
            manualStatus: 'auto',
          };
        }
      } else {
        nextRecords[wordId] = strategy.markAsLearned(wordId, existing, todayIso);
      }

      persist({
        ...snapshot,
        records: nextRecords,
        queuedWordIds: snapshot.queuedWordIds.filter((id) => id !== wordId),
      });
    },
    [persist, releaseImportancePin, snapshot, strategy, todayIso],
  );

  /**
   * Marca uma palavra como já gravada na memória (dispensada de revisões).
   * Idempotente na sessão de estudo e nunca consome a cota de 5 palavras novas do dia.
   */
  const markAsKnown = useCallback(
    (wordId: string, queueType?: StudySessionItem['queueType']) => {
      releaseImportancePin(wordId);
      const existing = snapshot.records[wordId] ?? null;
      const nextRecords = {
        ...snapshot.records,
        [wordId]: strategy.markAsLearned(wordId, existing, todayIso),
      };

      if (queueType === 'random_recall') {
        setCompletedRecallIdsToday((prev) => {
          if (prev.has(wordId)) return prev;
          const nextSet = new Set(prev);
          nextSet.add(wordId);
          return nextSet;
        });
      }

      persist({
        ...snapshot,
        records: nextRecords,
        queuedWordIds: snapshot.queuedWordIds.filter((id) => id !== wordId),
      });
    },
    [persist, releaseImportancePin, snapshot, strategy, todayIso],
  );

  const toggleReviewLater = useCallback(
    (wordId: string, deferDays = 1) => {
      releaseImportancePin(wordId);
      const existing = snapshot.records[wordId] ?? null;
      const nextRecords = { ...snapshot.records };

      if (existing?.manualStatus === 'review_later') {
        if (existing.repetitions === 0) {
          delete nextRecords[wordId];
        } else {
          nextRecords[wordId] = {
            ...existing,
            manualStatus: 'auto',
          };
        }
      } else {
        nextRecords[wordId] = strategy.markForReviewLater(
          wordId,
          existing,
          todayIso,
          deferDays,
        );
      }

      persist({
        ...snapshot,
        records: nextRecords,
        queuedWordIds: snapshot.queuedWordIds.filter((id) => id !== wordId),
      });
    },
    [persist, releaseImportancePin, snapshot, strategy, todayIso],
  );

  const studyReviewLaterWords = useCallback(() => {
    releaseImportancePin();
    const reviewLaterIds = Object.values(snapshot.records)
      .filter((r) => r.manualStatus === 'review_later')
      .map((r) => r.wordId);
    if (reviewLaterIds.length === 0) return;

    const merged = Array.from(
      new Set([...reviewLaterIds, ...snapshot.queuedWordIds]),
    );
    persist({
      ...snapshot,
      queuedWordIds: merged,
    });
  }, [persist, releaseImportancePin, snapshot]);

  const queueWordForToday = useCallback(
    (wordId: string) => {
      if (snapshot.queuedWordIds.includes(wordId)) return;
      persist({
        ...snapshot,
        queuedWordIds: [...snapshot.queuedWordIds, wordId],
      });
    },
    [persist, snapshot],
  );

  const removeQueuedWord = useCallback(
    (wordId: string) => {
      releaseImportancePin(wordId);
      persist({
        ...snapshot,
        queuedWordIds: snapshot.queuedWordIds.filter((id) => id !== wordId),
      });
    },
    [persist, releaseImportancePin, snapshot],
  );


  // IMP-R01/IMP-R03: importância é metadado independente; padrão 3 remove personalização sem criar memória
  const setWordImportance = useCallback(
    (wordId: string, importance: WordImportanceLevel) => {
      // IMP-R05: a nova prioridade não pode trocar a palavra que está sendo exibida
      if (sessionQueue[0]?.entry.id === wordId) {
        setImportancePinnedItem(sessionQueue[0]);
      }
      const importanceByWordId = { ...snapshot.importanceByWordId };
      if (importance === DEFAULT_WORD_IMPORTANCE) {
        delete importanceByWordId[wordId];
      } else {
        importanceByWordId[wordId] = importance;
      }

      persist({
        ...snapshot,
        importanceByWordId,
      });
    },
    [persist, sessionQueue, snapshot],
  );

  // STD-R14: direction/mode/level são preferências que não alteram o agendamento
  const updatePreferences = useCallback(
    (patch: Partial<StudyPreferences>) => {
      releaseImportancePin();
      persist({
        ...snapshot,
        preferences: {
          ...snapshot.preferences,
          ...patch,
        },
      });
    },
    [persist, releaseImportancePin, snapshot],
  );

  // STD-R12: extras aumentam a cota só na sessão em memória
  const requestExtraWords = useCallback((count = 5) => {
    setExtraNewAllowance((prev) => prev + count);
  }, []);

  const reshuffleSession = useCallback(() => {
    releaseImportancePin();
    setSessionSeed((prev) => prev + 1);
  }, [releaseImportancePin]);

  const loadDemoData = useCallback(() => {
    const demo = createDemoSnapshot(catalog, todayIso);
    releaseImportancePin();
    setPractice(null);
    setExtraNewAllowance(0);
    setCompletedRecallIdsToday(new Set());
    persist(demo);
  }, [catalog, persist, releaseImportancePin, todayIso]);

  const resetAllProgress = useCallback(async () => {
    const empty = await repository.clear();
    releaseImportancePin();
    setPractice(null);
    setExtraNewAllowance(0);
    setCompletedRecallIdsToday(new Set());
    setSnapshot(empty);
    setEngineInfo(repository.getEngineInfo());
    markLocalWrite();
    pushSnapshot(empty);
  }, [releaseImportancePin, repository]);

  const exportBackupJson = useCallback(() => {
    return repository.exportJson(snapshot);
  }, [repository, snapshot]);

  const importBackupJson = useCallback(
    async (rawJson: string) => {
      const imported = await repository.importJson(rawJson);
      releaseImportancePin();
      setPractice(null);
      setExtraNewAllowance(0);
      setCompletedRecallIdsToday(new Set());
      setSnapshot(imported);
      setEngineInfo(repository.getEngineInfo());
      markLocalWrite();
      pushSnapshot(imported);
    },
    [releaseImportancePin, repository],
  );

  // SYN-R10: merge do remoto com o estado atual; o push convergente sobe a
  // união para o Drive, deixando os dispositivos iguais (SYN-UC06)
  const mergeRemoteSnapshot = useCallback(
    async (remote: unknown) => {
      const merged = mergeSnapshots(
        snapshot,
        normalizeSnapshot(remote),
        getDriveSyncStatus().primary,
      );
      const imported = await repository.importJson(JSON.stringify(merged));
      releaseImportancePin();
      setPractice(null);
      setExtraNewAllowance(0);
      setCompletedRecallIdsToday(new Set());
      setSnapshot(imported);
      setEngineInfo(repository.getEngineInfo());
      markLocalWrite();
      void pushNow(imported);
    },
    [releaseImportancePin, repository, snapshot],
  );

  // SYN-R11: voltar à aba com sync ativa → pull + merge automático
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !isDriveSyncEnabled()) return;
      void pullIfNewer().then((remote) => {
        if (remote) void mergeRemoteSnapshot(remote);
      });
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [mergeRemoteSnapshot]);

  const exportSqliteBinary = useCallback(() => {
    return repository.exportSqliteBinary();
  }, [repository]);

  const importSqliteBinary = useCallback(
    async (bytes: Uint8Array) => {
      const imported = await repository.importSqliteBinary(bytes);
      releaseImportancePin();
      setPractice(null);
      setExtraNewAllowance(0);
      setCompletedRecallIdsToday(new Set());
      setSnapshot(imported);
      setEngineInfo(repository.getEngineInfo());
      markLocalWrite();
      pushSnapshot(imported);
    },
    [releaseImportancePin, repository],
  );

  return {
    catalog,
    strategy,
    todayIso,
    snapshot,
    isReady,
    initError,
    engineInfo,
    sessionQueue,
    metrics,
    practicableCount: practicableItems.length,
    practice,
    startPractice,
    advancePractice,
    endPractice,
    submitReview,
    markAsKnown,
    toggleLearned,
    toggleReviewLater,
    studyReviewLaterWords,
    queueWordForToday,
    removeQueuedWord,
    setWordImportance,
    updatePreferences,
    requestExtraWords,
    reshuffleSession,
    loadDemoData,
    resetAllProgress,
    exportBackupJson,
    importBackupJson,
    mergeRemoteSnapshot,
    exportSqliteBinary,
    importSqliteBinary,
  };
}
