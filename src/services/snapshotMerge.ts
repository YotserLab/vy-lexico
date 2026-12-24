/**
 * Merge de snapshots por união — SYN-R10.
 *
 * Dois dispositivos que estudaram em paralelo convergem sem perdas:
 * cada entidade mescla por chave em vez de um snapshot inteiro
 * substituir o outro (o antigo last-write-wins).
 */

import type {
  DailyActivityLog,
  StudyStoreSnapshot,
  WordMemoryRecord,
} from '../domain/types';

// SYN-R10: "mais avançado" = stage, depois repetições, depois última e
// próxima revisão — ordem total determinística entre os dois lados.
function compareRecords(
  a: WordMemoryRecord,
  b: WordMemoryRecord,
): number {
  if (a.stage !== b.stage) return a.stage - b.stage;
  if (a.repetitions !== b.repetitions) return a.repetitions - b.repetitions;
  if (a.lastReviewedDate !== b.lastReviewedDate) {
    return a.lastReviewedDate < b.lastReviewedDate ? -1 : 1;
  }
  if (a.nextReviewDate !== b.nextReviewDate) {
    return a.nextReviewDate < b.nextReviewDate ? -1 : 1;
  }
  return 0;
}

function mergeRecords(
  local: StudyStoreSnapshot['records'],
  remote: StudyStoreSnapshot['records'],
  localWinsTies: boolean,
): StudyStoreSnapshot['records'] {
  const merged: Record<string, WordMemoryRecord> = {};
  for (const wordId of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const a = local[wordId];
    const b = remote[wordId];
    if (!a) {
      merged[wordId] = b!;
    } else if (!b) {
      merged[wordId] = a;
    } else {
      const cmp = compareRecords(a, b);
      // SYN-R07: o dispositivo principal só desempata registros equivalentes
      merged[wordId] = cmp === 0 ? (localWinsTies ? a : b) : cmp > 0 ? a : b;
    }
  }
  return merged;
}

function mergeDailyLogs(
  local: StudyStoreSnapshot['dailyLogs'],
  remote: StudyStoreSnapshot['dailyLogs'],
): StudyStoreSnapshot['dailyLogs'] {
  const merged: Record<string, DailyActivityLog> = {};
  for (const date of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const a = local[date];
    const b = remote[date];
    merged[date] = {
      date,
      newWordsStudied: Math.max(a?.newWordsStudied ?? 0, b?.newWordsStudied ?? 0),
      reviewsCompleted: Math.max(a?.reviewsCompleted ?? 0, b?.reviewsCompleted ?? 0),
      correctCount: Math.max(a?.correctCount ?? 0, b?.correctCount ?? 0),
    };
  }
  return merged;
}

// SYN-R10: união de snapshots — local primeiro na fila, preferências do
// dispositivo preservadas (são escolhas por aparelho).
export function mergeSnapshots(
  local: StudyStoreSnapshot,
  remote: StudyStoreSnapshot,
  localWinsTies = false,
): StudyStoreSnapshot {
  const queuedWordIds = [
    ...local.queuedWordIds,
    ...remote.queuedWordIds.filter((id) => !local.queuedWordIds.includes(id)),
  ];
  const importanceByWordId: StudyStoreSnapshot['importanceByWordId'] = {};
  for (const wordId of new Set([
    ...Object.keys(local.importanceByWordId),
    ...Object.keys(remote.importanceByWordId),
  ])) {
    const a = local.importanceByWordId[wordId] ?? 0;
    const b = remote.importanceByWordId[wordId] ?? 0;
    const max = Math.max(a, b);
    if (max > 0) {
      importanceByWordId[wordId] = max as StudyStoreSnapshot['importanceByWordId'][string];
    }
  }
  return {
    version: Math.max(local.version, remote.version),
    records: mergeRecords(local.records, remote.records, localWinsTies),
    dailyLogs: mergeDailyLogs(local.dailyLogs, remote.dailyLogs),
    queuedWordIds,
    importanceByWordId,
    preferences: local.preferences,
    streakDays: Math.max(local.streakDays, remote.streakDays),
    lastStudyDate:
      (local.lastStudyDate ?? '') >= (remote.lastStudyDate ?? '')
        ? local.lastStudyDate
        : remote.lastStudyDate,
  };
}
