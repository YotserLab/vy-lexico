import { describe, expect, test } from 'vitest';
import type {
  StudyStoreSnapshot,
  WordMemoryRecord,
} from '../domain/types';
import {
  createEmptySnapshot,
  DEFAULT_PREFERENCES,
} from '../repositories/studyProgressRepository';
import { mergeSnapshots } from './snapshotMerge';

function record(partial: Partial<WordMemoryRecord>): WordMemoryRecord {
  return {
    wordId: 'w',
    stage: 0,
    intervalDays: 1,
    repetitions: 0,
    lapses: 0,
    manualStatus: 'auto',
    firstStudiedDate: '2025-01-01',
    lastReviewedDate: '2025-01-01',
    nextReviewDate: '2025-01-02',
    ...partial,
  };
}

function snapshot(partial: Partial<StudyStoreSnapshot>): StudyStoreSnapshot {
  return { ...createEmptySnapshot(), ...partial };
}

describe('mergeSnapshots — SYN-R10', () => {
  test('SYN-R10: registros de palavras diferentes unem sem perder nenhum lado', () => {
    const local = snapshot({
      records: { phone: record({ stage: 3 }) },
    });
    const remote = snapshot({
      records: { tablet: record({ stage: 4 }) },
    });
    const merged = mergeSnapshots(local, remote);
    expect(Object.keys(merged.records).sort()).toEqual(['phone', 'tablet']);
    expect(merged.records.phone.stage).toBe(3);
    expect(merged.records.tablet.stage).toBe(4);
  });

  test('SYN-R10: mesma palavra fica com o registro mais avançado (stage)', () => {
    const local = snapshot({
      records: { w: record({ stage: 5, repetitions: 10 }) },
    });
    const remote = snapshot({
      records: { w: record({ stage: 2, repetitions: 30 }) },
    });
    const merged = mergeSnapshots(local, remote);
    expect(merged.records.w.stage).toBe(5);
    expect(merged.records.w.repetitions).toBe(10);
  });

  test('SYN-R10: mesmo stage, vence mais repetições; depois última revisão', () => {
    const local = snapshot({
      records: {
        a: record({ stage: 2, repetitions: 5 }),
        b: record({ stage: 2, repetitions: 3, lastReviewedDate: '2025-03-01' }),
      },
    });
    const remote = snapshot({
      records: {
        a: record({ stage: 2, repetitions: 2 }),
        b: record({ stage: 2, repetitions: 3, lastReviewedDate: '2025-01-01' }),
      },
    });
    const merged = mergeSnapshots(local, remote);
    expect(merged.records.a.repetitions).toBe(5);
    expect(merged.records.b.lastReviewedDate).toBe('2025-03-01');
  });

  test('SYN-R07: registro empatado desempata para o local só no principal', () => {
    const rec = record({ stage: 2, repetitions: 3 });
    const localRec = { ...rec, manualStatus: 'learned' as const };
    const remoteRec = { ...rec, manualStatus: 'review_later' as const };
    const local = snapshot({ records: { w: localRec } });
    const remote = snapshot({ records: { w: remoteRec } });

    expect(mergeSnapshots(local, remote, true).records.w.manualStatus).toBe(
      'learned',
    );
    expect(mergeSnapshots(local, remote, false).records.w.manualStatus).toBe(
      'review_later',
    );
  });

  test('SYN-R10: dailyLogs unem por data com máximo por contador', () => {
    const local = snapshot({
      dailyLogs: {
        '2025-01-10': {
          date: '2025-01-10',
          newWordsStudied: 5,
          reviewsCompleted: 2,
          correctCount: 6,
        },
        '2025-01-11': {
          date: '2025-01-11',
          newWordsStudied: 3,
          reviewsCompleted: 0,
          correctCount: 3,
        },
      },
    });
    const remote = snapshot({
      dailyLogs: {
        '2025-01-10': {
          date: '2025-01-10',
          newWordsStudied: 2,
          reviewsCompleted: 8,
          correctCount: 9,
        },
        '2025-01-12': {
          date: '2025-01-12',
          newWordsStudied: 4,
          reviewsCompleted: 1,
          correctCount: 4,
        },
      },
    });
    const merged = mergeSnapshots(local, remote);
    expect(Object.keys(merged.dailyLogs).sort()).toEqual([
      '2025-01-10',
      '2025-01-11',
      '2025-01-12',
    ]);
    expect(merged.dailyLogs['2025-01-10']).toEqual({
      date: '2025-01-10',
      newWordsStudied: 5,
      reviewsCompleted: 8,
      correctCount: 9,
    });
  });

  test('SYN-R10: fila une preservando a ordem local e anexando extras do remoto', () => {
    const local = snapshot({ queuedWordIds: ['a', 'b'] });
    const remote = snapshot({ queuedWordIds: ['b', 'c', 'd'] });
    expect(mergeSnapshots(local, remote).queuedWordIds).toEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
  });

  test('SYN-R10: importância por palavra fica com o valor máximo', () => {
    const local = snapshot({ importanceByWordId: { a: 5, b: 2 } });
    const remote = snapshot({ importanceByWordId: { a: 1, c: 4 } });
    const merged = mergeSnapshots(local, remote);
    expect(merged.importanceByWordId).toEqual({ a: 5, b: 2, c: 4 });
  });

  test('SYN-R10: streak e última data ficam com os maiores; preferências são do dispositivo', () => {
    const local = snapshot({
      streakDays: 10,
      lastStudyDate: '2025-02-01',
      preferences: { ...DEFAULT_PREFERENCES, fontScale: 'xlarge' },
    });
    const remote = snapshot({
      streakDays: 4,
      lastStudyDate: '2025-03-01',
      preferences: { ...DEFAULT_PREFERENCES, fontScale: 'default' },
    });
    const merged = mergeSnapshots(local, remote);
    expect(merged.streakDays).toBe(10);
    expect(merged.lastStudyDate).toBe('2025-03-01');
    expect(merged.preferences.fontScale).toBe('xlarge');
  });

  test('SYN-R10: merge é idempotente — mesclar o resultado de novo não muda nada', () => {
    const local = snapshot({
      records: { w: record({ stage: 3 }) },
      streakDays: 7,
    });
    const remote = snapshot({
      records: { x: record({ stage: 1 }), w: record({ stage: 2 }) },
      streakDays: 2,
    });
    const once = mergeSnapshots(local, remote);
    const twice = mergeSnapshots(once, remote);
    expect(twice).toEqual(once);
  });
});
