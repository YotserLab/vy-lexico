import {
  RecallQuality,
  RetentionPhase,
  RetentionStage,
  WordMemoryRecord,
} from '../domain/types';
import { addDaysIso, diffDaysIso } from './dateUtils';

export interface ScheduleOutcome {
  readonly nextStage: RetentionStage;
  readonly intervalDays: number;
  readonly nextReviewDate: string;
}

export interface ISpacedRepetitionStrategy {
  readonly name: string;
  computeNext(
    current: WordMemoryRecord | null,
    quality: RecallQuality,
    todayIso: string,
  ): ScheduleOutcome;
  applyReview(
    wordId: string,
    current: WordMemoryRecord | null,
    quality: RecallQuality,
    todayIso: string,
  ): WordMemoryRecord;
  markAsLearned(
    wordId: string,
    current: WordMemoryRecord | null,
    todayIso: string,
  ): WordMemoryRecord;
  markForReviewLater(
    wordId: string,
    current: WordMemoryRecord | null,
    todayIso: string,
    deferDays?: number,
  ): WordMemoryRecord;
  classifyPhase(record: WordMemoryRecord | null): RetentionPhase;
  isDue(record: WordMemoryRecord, todayIso: string): boolean;
}

/**
 * Estratégia concreta alinhada ao ciclo solicitado:
 * 1) Estudo inicial (Dia 0) -> Reforço em 1 dia
 * 2) Repetição dentro da 1ª semana: Dia 1 (+2d -> Dia 3) -> Dia 3 (+4d -> Dia 7)
 * 3) Após consolidar na 1ª semana (Dia 7) -> Revisão Mensal (+30 dias)
 * 4) Após aprovação na revisão mensal -> Fixada (revisão de manutenção mensal/bimestral: +30d ou +60d)
 * Em caso de esquecimento, retorna para o ciclo de reforço semanal (+1 dia).
 */
export class WeeklyMonthlyRetentionStrategy implements ISpacedRepetitionStrategy {
  public readonly name = 'Ciclo Semanal (1d → 3d → 7d) + Revisão Mensal (30d)';

  public computeNext(
    current: WordMemoryRecord | null,
    quality: RecallQuality,
    todayIso: string,
  ): ScheduleOutcome {
    const currentStage: RetentionStage = current ? current.stage : 0;

    // STD-R01: 'forgot' retorna ao stage 0 com +1d e incrementa lapses
    if (quality === 'forgot') {
      return {
        nextStage: 0,
        intervalDays: 1,
        nextReviewDate: addDaysIso(todayIso, 1),
      };
    }

    // STD-R03: 'hard' atrasa a progressão com intervalos curtos
    if (quality === 'hard') {
      if (currentStage === 0) {
        return { nextStage: 1, intervalDays: 1, nextReviewDate: addDaysIso(todayIso, 1) };
      }
      if (currentStage === 1) {
        return { nextStage: 1, intervalDays: 2, nextReviewDate: addDaysIso(todayIso, 2) };
      }
      if (currentStage === 2) {
        return { nextStage: 2, intervalDays: 3, nextReviewDate: addDaysIso(todayIso, 3) };
      }
      if (currentStage === 3) {
        return { nextStage: 3, intervalDays: 7, nextReviewDate: addDaysIso(todayIso, 7) };
      }
      return { nextStage: 4, intervalDays: 15, nextReviewDate: addDaysIso(todayIso, 15) };
    }

    // STD-R03: 'easy' acelera a progressão
    if (quality === 'easy') {
      if (!current || currentStage === 0) {
        return { nextStage: 2, intervalDays: 3, nextReviewDate: addDaysIso(todayIso, 3) };
      }
      if (currentStage === 1) {
        return { nextStage: 3, intervalDays: 7, nextReviewDate: addDaysIso(todayIso, 7) };
      }
      if (currentStage === 2 || currentStage === 3) {
        return { nextStage: 4, intervalDays: 30, nextReviewDate: addDaysIso(todayIso, 30) };
      }
      return { nextStage: 5, intervalDays: 60, nextReviewDate: addDaysIso(todayIso, 60) };
    }

    // STD-R02: 'good' progride 0→1(+1d) 1→2(+2d) 2→3(+4d) 3→4(+30d) 4→5(+30d) 5→5(+60d)
    if (!current) {
      return { nextStage: 1, intervalDays: 1, nextReviewDate: addDaysIso(todayIso, 1) };
    }

    switch (currentStage) {
      case 0:
        return { nextStage: 1, intervalDays: 1, nextReviewDate: addDaysIso(todayIso, 1) };
      case 1:
        return { nextStage: 2, intervalDays: 2, nextReviewDate: addDaysIso(todayIso, 2) };
      case 2:
        return { nextStage: 3, intervalDays: 4, nextReviewDate: addDaysIso(todayIso, 4) };
      case 3:
        return { nextStage: 4, intervalDays: 30, nextReviewDate: addDaysIso(todayIso, 30) };
      case 4:
        return { nextStage: 5, intervalDays: 30, nextReviewDate: addDaysIso(todayIso, 30) };
      case 5:
      default:
        return { nextStage: 5, intervalDays: 60, nextReviewDate: addDaysIso(todayIso, 60) };
    }
  }

  public applyReview(
    wordId: string,
    current: WordMemoryRecord | null,
    quality: RecallQuality,
    todayIso: string,
  ): WordMemoryRecord {
    const outcome = this.computeNext(current, quality, todayIso);
    const isLapse = quality === 'forgot';

    return {
      wordId,
      stage: outcome.nextStage,
      intervalDays: outcome.intervalDays,
      repetitions: (current?.repetitions ?? 0) + 1,
      lapses: (current?.lapses ?? 0) + (isLapse ? 1 : 0),
      manualStatus: 'auto',
      firstStudiedDate: current?.firstStudiedDate ?? todayIso,
      lastReviewedDate: todayIso,
      nextReviewDate: outcome.nextReviewDate,
    };
  }

  // STD-R04: aprendida fixa stage 5, intervalo 60d, manualStatus learned
  public markAsLearned(
    wordId: string,
    current: WordMemoryRecord | null,
    todayIso: string,
  ): WordMemoryRecord {
    return {
      wordId,
      stage: 5,
      intervalDays: 60,
      repetitions: Math.max(1, current?.repetitions ?? 1),
      lapses: current?.lapses ?? 0,
      manualStatus: 'learned',
      firstStudiedDate: current?.firstStudiedDate ?? todayIso,
      lastReviewedDate: todayIso,
      nextReviewDate: addDaysIso(todayIso, 60),
    };
  }

  // STD-R05: review_later adia nextReviewDate em deferDays preservando stage ≤3
  public markForReviewLater(
    wordId: string,
    current: WordMemoryRecord | null,
    todayIso: string,
    deferDays = 1,
  ): WordMemoryRecord {
    const safeDefer = Math.max(0, deferDays);
    return {
      wordId,
      stage: current && current.stage <= 3 ? current.stage : 1,
      intervalDays: Math.max(1, safeDefer),
      repetitions: current?.repetitions ?? 0,
      lapses: current?.lapses ?? 0,
      manualStatus: 'review_later',
      firstStudiedDate: current?.firstStudiedDate ?? todayIso,
      lastReviewedDate: current?.lastReviewedDate ?? todayIso,
      nextReviewDate: addDaysIso(todayIso, safeDefer),
    };
  }

  // STD-R06: classificação de fase new/weekly/monthly/mastered
  public classifyPhase(record: WordMemoryRecord | null): RetentionPhase {
    if (!record) return 'new';
    if (record.manualStatus === 'learned') return 'mastered';
    if (record.stage <= 3) return 'weekly';
    if (record.stage === 4) return 'monthly';
    return 'mastered';
  }

  // STD-R06: vencido quando não learned e nextReviewDate ≤ hoje
  public isDue(record: WordMemoryRecord, todayIso: string): boolean {
    if (record.manualStatus === 'learned') {
      return false;
    }
    return diffDaysIso(todayIso, record.nextReviewDate) <= 0;
  }
}

export const defaultRetentionStrategy: ISpacedRepetitionStrategy =
  new WeeklyMonthlyRetentionStrategy();
