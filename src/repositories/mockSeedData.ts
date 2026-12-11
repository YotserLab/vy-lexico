import { IDictionaryCatalog } from '../data/dictionaryCatalog';
import {
  DailyActivityLog,
  StudyStoreSnapshot,
  WordMemoryRecord,
} from '../domain/types';
import { addDaysIso, getTodayIso } from '../services/dateUtils';
import { DEFAULT_PREFERENCES, STORE_VERSION } from './studyProgressRepository';

/**
 * Toggle global de isolamento de dados mocados.
 * Por padrão inicia em `false` (banco SQLite Wasm 100% zerado para uso real).
 */
export const USE_MOCK_DATA_DEFAULT = false;

export function createDemoSnapshot(
  catalog: IDictionaryCatalog,
  todayIso: string = getTodayIso(),
): StudyStoreSnapshot {
  const basic = catalog.getByLevel('basic');
  const inter = catalog.getByLevel('intermediate');
  const adv = catalog.getByLevel('advanced');

  const records: Record<string, WordMemoryRecord> = {};

  // 3 palavras vencendo hoje no ciclo semanal (24h, 72h e fechamento de 7 dias)
  const weeklyDueSeeds = [
    { entry: basic[0], stage: 1 as const, daysAgo: 1, interval: 1, reps: 1 },
    { entry: basic[1], stage: 2 as const, daysAgo: 3, interval: 2, reps: 2 },
    { entry: inter[0], stage: 3 as const, daysAgo: 7, interval: 4, reps: 3 },
  ];

  for (const seed of weeklyDueSeeds) {
    if (!seed.entry) continue;
    records[seed.entry.id] = {
      wordId: seed.entry.id,
      stage: seed.stage,
      intervalDays: seed.interval,
      repetitions: seed.reps,
      lapses: 0,
      manualStatus: 'auto',
      firstStudiedDate: addDaysIso(todayIso, -seed.daysAgo),
      lastReviewedDate: addDaysIso(todayIso, -seed.interval),
      nextReviewDate: todayIso,
    };
  }

  // 2 palavras vencendo hoje na revisão mensal (30 dias após fechamento semanal)
  const monthlyDueSeeds = [
    { entry: basic[2], daysAgo: 37 },
    { entry: adv[0], daysAgo: 37 },
  ];

  for (const seed of monthlyDueSeeds) {
    if (!seed.entry) continue;
    records[seed.entry.id] = {
      wordId: seed.entry.id,
      stage: 4,
      intervalDays: 30,
      repetitions: 4,
      lapses: 0,
      manualStatus: 'auto',
      firstStudiedDate: addDaysIso(todayIso, -seed.daysAgo),
      lastReviewedDate: addDaysIso(todayIso, -30),
      nextReviewDate: todayIso,
    };
  }

  // 10 palavras agendadas para os próximos dias da semana e mês
  const upcomingOffsets = [1, 1, 2, 3, 4, 6, 12, 18, 25, 29];
  upcomingOffsets.forEach((offset, idx) => {
    const pool = idx % 3 === 0 ? basic : idx % 3 === 1 ? inter : adv;
    const entry = pool[idx + 4];
    if (!entry) return;
    const isMonthly = offset > 7;
    records[entry.id] = {
      wordId: entry.id,
      stage: isMonthly ? 4 : offset <= 2 ? 1 : 2,
      intervalDays: isMonthly ? 30 : offset <= 2 ? 2 : 4,
      repetitions: isMonthly ? 4 : 2,
      lapses: 0,
      manualStatus: idx === 1 || idx === 3 ? 'review_later' : 'auto',
      firstStudiedDate: addDaysIso(todayIso, isMonthly ? -32 + offset : -3),
      lastReviewedDate: addDaysIso(todayIso, -1),
      nextReviewDate: addDaysIso(todayIso, offset),
    };
  });

  // 5 palavras já marcadas como aprendidas/fixadas
  for (let i = 0; i < 5; i++) {
    const entry = basic[20 + i];
    if (!entry) continue;
    records[entry.id] = {
      wordId: entry.id,
      stage: 5,
      intervalDays: 60,
      repetitions: 5,
      lapses: 0,
      manualStatus: i < 2 ? 'learned' : 'auto',
      firstStudiedDate: addDaysIso(todayIso, -70),
      lastReviewedDate: addDaysIso(todayIso, -5),
      nextReviewDate: addDaysIso(todayIso, 55),
    };
  }

  const dailyLogs: Record<string, DailyActivityLog> = {};
  for (let d = 1; d <= 6; d++) {
    const date = addDaysIso(todayIso, -d);
    dailyLogs[date] = {
      date,
      newWordsStudied: 5,
      reviewsCompleted: 4 + (d % 3),
      correctCount: 8 + (d % 2),
    };
  }

  return {
    version: STORE_VERSION,
    records,
    dailyLogs,
    queuedWordIds: [],
    importanceByWordId: {},
    preferences: {
      ...DEFAULT_PREFERENCES,
      activeLevelFilter: 'all',
    },
    streakDays: 6,
    lastStudyDate: addDaysIso(todayIso, -1),
  };
}
