import { IDictionaryCatalog } from '../data/dictionaryCatalog';
import {
  StudySessionItem,
  StudyStoreSnapshot,
} from '../domain/types';
import { ISpacedRepetitionStrategy } from './spacedRepetitionStrategy';

function hashScore(seedKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    h ^= seedKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = (h + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function stableShuffleByKey<T>(
  items: readonly T[],
  keyPrefix: string,
  getId: (item: T) => string,
): T[] {
  return [...items]
    .map((item) => ({ item, score: hashScore(`${keyPrefix}:${getId(item)}`) }))
    .sort((a, b) => a.score - b.score)
    .map((x) => x.item);
}

export interface BuildSessionQueueParams {
  readonly catalog: IDictionaryCatalog;
  readonly snapshot: StudyStoreSnapshot;
  readonly strategy: ISpacedRepetitionStrategy;
  readonly todayIso: string;
  readonly extraNewAllowance: number;
  readonly sessionSeed: number;
  readonly completedRecallIdsToday: ReadonlySet<string>;
}

const RANDOM_RECALL_TARGET = 3;

/**
 * Monta a fila da sessão diária seguindo a regra:
 * - Exatamente N palavras novas aleatórias do nível escolhido (padrão 5/dia)
 * - + Revisões vencidas (semanais e mensais)
 * - + Reforço aleatório ("para lembrar") de palavras já estudadas (até 3 extras quando houver poucas vencidas)
 * - Tudo intercalado aleatoriamente com ordem estável por seed, garantindo que revisões e
 *   palavras já lembradas NUNCA consumam a cota das 5 palavras novas do dia.
 */
// STD-R07: fila = revisões vencidas + até 3 reforços + fila manual + novas até a meta, ordem estável por seed
export function buildRandomizedSessionQueue(
  params: BuildSessionQueueParams,
): StudySessionItem[] {
  const {
    catalog,
    snapshot,
    strategy,
    todayIso,
    extraNewAllowance,
    sessionSeed,
    completedRecallIdsToday,
  } = params;

  const seedPrefix = `${todayIso}:${snapshot.preferences.activeLevelFilter}:${sessionSeed}`;
  const todayLog = snapshot.dailyLogs[todayIso];
  const reviewsDoneToday = todayLog?.reviewsCompleted ?? 0;

  const includedIds = new Set<string>();
  const recallItems: StudySessionItem[] = [];

  // 1) Revisões vencidas do ciclo semanal (1–7d) e mensal (30d)
  const allRecords = Object.values(snapshot.records);
  const dueWeekly: StudySessionItem[] = [];
  const dueMonthly: StudySessionItem[] = [];
  const nonDueStudiedCandidates: StudySessionItem[] = [];

  for (const record of allRecords) {
    const entry = catalog.getById(record.wordId);
    if (!entry) continue;

    if (strategy.isDue(record, todayIso)) {
      const phase = strategy.classifyPhase(record);
      includedIds.add(entry.id);
      if (phase === 'weekly') {
        dueWeekly.push({ entry, record, queueType: 'weekly_review' });
      } else {
        dueMonthly.push({ entry, record, queueType: 'monthly_review' });
      }
    } else if (
      record.manualStatus !== 'learned' &&
      record.lastReviewedDate !== todayIso &&
      !completedRecallIdsToday.has(entry.id)
    ) {
      nonDueStudiedCandidates.push({
        entry,
        record,
        queueType: 'random_recall',
      });
    }
  }

  recallItems.push(...dueWeekly, ...dueMonthly);

  // STD-R10: reforço aleatório limitado a completar 3/dia, exclui learned/revisadas hoje
  // 2) Se houver poucas revisões vencidas hoje, sorteia algumas palavras já estudadas
  // em dias anteriores para exercitar a memória aleatoriamente (limitado ao alvo diário)
  const alreadyCompletedRecalls = Math.max(
    completedRecallIdsToday.size,
    reviewsDoneToday,
  );
  const extraRecallNeeded = Math.max(
    0,
    RANDOM_RECALL_TARGET - recallItems.length - alreadyCompletedRecalls,
  );
  if (extraRecallNeeded > 0 && nonDueStudiedCandidates.length > 0) {
    const pickedRecall = stableShuffleByKey(
      nonDueStudiedCandidates,
      `${seedPrefix}:recall`,
      (item) => item.entry.id,
    ).slice(0, extraRecallNeeded);
    for (const item of pickedRecall) {
      if (includedIds.has(item.entry.id)) continue;
      includedIds.add(item.entry.id);
      recallItems.push(item);
    }
  }

  // 3) Palavras selecionadas manualmente pelo usuário no dicionário
  const manualQueued: StudySessionItem[] = [];
  for (const wordId of snapshot.queuedWordIds) {
    if (includedIds.has(wordId)) continue;
    const entry = catalog.getById(wordId);
    if (!entry) continue;
    includedIds.add(entry.id);
    manualQueued.push({
      entry,
      record: snapshot.records[wordId] ?? null,
      queueType: 'queued',
    });
  }

  // STD-R13: novas apenas do nível ativo, excluindo já registradas/incluídas
  // 4) 5 palavras novas aleatórias do nível escolhido (que ainda não foram estudadas/aprendidas)
  const studiedNewToday = todayLog?.newWordsStudied ?? 0;
  const totalNewTarget = snapshot.preferences.dailyNewGoal + extraNewAllowance;
  const remainingNew = Math.max(0, totalNewTarget - studiedNewToday);

  const newTodayItems: StudySessionItem[] = [];
  if (remainingNew > 0) {
    const pool =
      snapshot.preferences.activeLevelFilter === 'all'
        ? catalog.all
        : catalog.getByLevel(snapshot.preferences.activeLevelFilter);

    const unstudiedPool = pool.filter(
      (entry) => !snapshot.records[entry.id] && !includedIds.has(entry.id),
    );

    const shuffledNew = stableShuffleByKey(
      unstudiedPool,
      `${seedPrefix}:new`,
      (entry) => entry.id,
    );
    for (const entry of shuffledNew) {
      if (newTodayItems.length >= remainingNew) break;
      includedIds.add(entry.id);
      newTodayItems.push({
        entry,
        record: null,
        queueType: 'new_today',
      });
    }
  }

  // 5) Intercala aleatoriamente as palavras novas com as palavras para lembrar
  const combined = [...manualQueued, ...recallItems, ...newTodayItems];
  return stableShuffleByKey(
    combined,
    `${seedPrefix}:order`,
    (item) => item.entry.id,
  );
}
