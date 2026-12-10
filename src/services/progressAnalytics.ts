import { DailyActivityLog, WordMemoryRecord } from '../domain/types';
import { addDaysIso } from './dateUtils';

export type ProgressRangeDays = 7 | 30 | 90;

export interface DailyProgressPoint {
  readonly date: string;
  readonly newWords: number;
  readonly reviews: number;
  readonly totalActivity: number;
  readonly correctCount: number;
  readonly accuracyPct: number | null;
  readonly cumulativeStudied: number;
}

export interface HeatmapCell {
  readonly date: string;
  readonly newWords: number;
  readonly reviews: number;
  readonly totalActivity: number;
  readonly intensity: 0 | 1 | 2 | 3;
}

export interface ProgressAnalyticsSummary {
  readonly rangeDays: ProgressRangeDays;
  readonly series: readonly DailyProgressPoint[];
  readonly heatmap84Days: readonly HeatmapCell[];
  readonly totalStudiedAllTime: number;
  readonly newInRange: number;
  readonly reviewsInRange: number;
  readonly activeDaysInRange: number;
  readonly retentionAccuracyPct: number | null;
  readonly averageNewPerActiveDay: number;
  readonly estimatedDaysToCompleteCatalog: number | null;
}

export function buildProgressAnalytics(params: {
  readonly dailyLogs: Record<string, DailyActivityLog>;
  readonly records: Record<string, WordMemoryRecord>;
  readonly todayIso: string;
  readonly rangeDays: ProgressRangeDays;
  readonly totalCatalog: number;
  readonly dailyNewGoal: number;
}): ProgressAnalyticsSummary {
  const {
    dailyLogs,
    records,
    todayIso,
    rangeDays,
    totalCatalog,
    dailyNewGoal,
  } = params;

  const allRecords = Object.values(records);
  const firstStudiedByDate = new Map<string, number>();
  for (const record of allRecords) {
    const prev = firstStudiedByDate.get(record.firstStudiedDate) ?? 0;
    firstStudiedByDate.set(record.firstStudiedDate, prev + 1);
  }

  const startDate = addDaysIso(todayIso, -(rangeDays - 1));

  // Total acumulado antes do início da janela selecionada
  let runningCumulative = 0;
  for (const [date, count] of firstStudiedByDate.entries()) {
    if (date < startDate) {
      runningCumulative += count;
    }
  }

  const series: DailyProgressPoint[] = [];
  let newInRange = 0;
  let reviewsInRange = 0;
  let totalAttemptsInRange = 0;
  let totalCorrectInRange = 0;
  let activeDaysInRange = 0;

  for (let offset = -(rangeDays - 1); offset <= 0; offset++) {
    const date = addDaysIso(todayIso, offset);
    const log = dailyLogs[date];
    const introducedOnDate = firstStudiedByDate.get(date) ?? 0;

    const newWords = log?.newWordsStudied ?? introducedOnDate;
    const reviews = log?.reviewsCompleted ?? 0;
    const totalActivity = newWords + reviews;
    const correctCount = log?.correctCount ?? 0;

    runningCumulative += introducedOnDate;

    if (totalActivity > 0) {
      activeDaysInRange += 1;
    }
    newInRange += newWords;
    reviewsInRange += reviews;
    totalAttemptsInRange += totalActivity;
    totalCorrectInRange += Math.min(correctCount, totalActivity);

    const accuracyPct =
      totalActivity > 0
        ? Math.round((Math.min(correctCount, totalActivity) / totalActivity) * 100)
        : null;

    series.push({
      date,
      newWords,
      reviews,
      totalActivity,
      correctCount,
      accuracyPct,
      cumulativeStudied: runningCumulative,
    });
  }

  // Mapa de constância das últimas 12 semanas (84 dias)
  const heatmap84Days: HeatmapCell[] = [];
  for (let offset = -83; offset <= 0; offset++) {
    const date = addDaysIso(todayIso, offset);
    const log = dailyLogs[date];
    const introducedOnDate = firstStudiedByDate.get(date) ?? 0;
    const newWords = log?.newWordsStudied ?? introducedOnDate;
    const reviews = log?.reviewsCompleted ?? 0;
    const totalActivity = newWords + reviews;

    let intensity: 0 | 1 | 2 | 3 = 0;
    if (totalActivity >= 10) intensity = 3;
    else if (totalActivity >= 5) intensity = 2;
    else if (totalActivity >= 1) intensity = 1;

    heatmap84Days.push({
      date,
      newWords,
      reviews,
      totalActivity,
      intensity,
    });
  }

  // Taxa de acerto no período (fallback para histórico total se período estiver zerado)
  let retentionAccuracyPct: number | null = null;
  if (totalAttemptsInRange > 0) {
    retentionAccuracyPct = Math.round(
      (totalCorrectInRange / totalAttemptsInRange) * 100,
    );
  } else {
    let allAttempts = 0;
    let allCorrect = 0;
    for (const log of Object.values(dailyLogs)) {
      const attempts = log.newWordsStudied + log.reviewsCompleted;
      allAttempts += attempts;
      allCorrect += Math.min(log.correctCount, attempts);
    }
    if (allAttempts > 0) {
      retentionAccuracyPct = Math.round((allCorrect / allAttempts) * 100);
    }
  }

  const averageNewPerActiveDay =
    activeDaysInRange > 0
      ? Math.round((newInRange / activeDaysInRange) * 10) / 10
      : 0;

  const remainingCatalog = Math.max(0, totalCatalog - allRecords.length);
  const pacePerDay = Math.max(averageNewPerActiveDay, dailyNewGoal);
  const estimatedDaysToCompleteCatalog =
    remainingCatalog > 0 && pacePerDay > 0
      ? Math.ceil(remainingCatalog / pacePerDay)
      : remainingCatalog === 0
        ? 0
        : null;

  return {
    rangeDays,
    series,
    heatmap84Days,
    totalStudiedAllTime: allRecords.length,
    newInRange,
    reviewsInRange,
    activeDaysInRange,
    retentionAccuracyPct,
    averageNewPerActiveDay,
    estimatedDaysToCompleteCatalog,
  };
}
