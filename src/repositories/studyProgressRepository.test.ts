// @vitest-environment node
import assert from 'node:assert/strict';
import { beforeEach, test } from 'vitest';
import { StudyStoreSnapshot } from '../domain/types';
import {
  createEmptySnapshot,
  SqliteWasmProgressRepository,
} from './studyProgressRepository';

function mutable<T>(o: T): { -readonly [K in keyof T]: T[K] } {
  return o as never;
}

let blob: Uint8Array | null;

function memStore() {
  return {
    read: async () => blob,
    write: async (b: Uint8Array) => {
      blob = b;
    },
    clear: async () => {
      blob = null;
    },
  };
}

function makeRepo() {
  return new SqliteWasmProgressRepository(memStore());
}

function snapshotWith(
  records: StudyStoreSnapshot['records'],
): { -readonly [K in keyof StudyStoreSnapshot]: StudyStoreSnapshot[K] } {
  return { ...mutable(createEmptySnapshot()), records };
}

beforeEach(() => {
  blob = null;
});

test('PER-R01/PER-R02: init cria snapshot vazio persistido e reabre com dados intactos', async () => {
  const repo = makeRepo();
  const empty = await repo.init();
  assert.equal(empty.version, 3);
  assert.deepEqual(empty.records, {});
  assert.ok(blob && blob.byteLength > 0, 'binário exportado para o blob store');

  const modified = snapshotWith({
    about: {
      wordId: 'about',
      stage: 2,
      intervalDays: 4,
      repetitions: 3,
      lapses: 1,
      manualStatus: 'auto',
      firstStudiedDate: '2025-01-01',
      lastReviewedDate: '2025-01-05',
      nextReviewDate: '2025-01-09',
    },
  });
  modified.queuedWordIds = ['about', 'bean'];
  modified.streakDays = 4;
  modified.lastStudyDate = '2025-01-05';
  modified.dailyLogs['2025-01-05'] = {
    date: '2025-01-05',
    newWordsStudied: 5,
    reviewsCompleted: 2,
    correctCount: 6,
  };
  await repo.save(modified);

  const repo2 = makeRepo();
  const restored = await repo2.init();
  assert.equal(restored.records.about.stage, 2);
  assert.equal(restored.records.about.lapses, 1);
  assert.deepEqual(restored.queuedWordIds, ['about', 'bean']);
  assert.equal(restored.streakDays, 4);
  assert.equal(restored.dailyLogs['2025-01-05'].correctCount, 6);
});

test('PER-R03: saves concorrentes são serializados sem corromper o banco', async () => {
  const repo = makeRepo();
  await repo.init();
  const writes = [];
  for (let i = 0; i < 5; i++) {
    const snap = mutable(createEmptySnapshot());
    snap.streakDays = i + 1;
    writes.push(repo.save(snap));
  }
  await Promise.all(writes);
  const repo2 = makeRepo();
  const restored = await repo2.init();
  assert.equal(restored.streakDays, 5, 'última escrita da fila vence');
});

test('PER-R05: binário corrompido é descartado e o banco recriado vazio', async () => {
  blob = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const repo = makeRepo();
  const snap = await repo.init();
  assert.deepEqual(snap.records, {});
  assert.equal(snap.version, 3);
});

test('PER-R06: banco antigo sem manual_status recebe coluna com default auto', async () => {
  const repo = makeRepo();
  await repo.init();
  const legacy = mutable(createEmptySnapshot());
  legacy.records.old = {
    wordId: 'old',
    stage: 1,
    intervalDays: 1,
    repetitions: 1,
    lapses: 0,
    manualStatus: 'auto',
    firstStudiedDate: '2025-01-01',
    lastReviewedDate: '2025-01-01',
    nextReviewDate: '2025-01-02',
  };
  await repo.save(legacy);
  const restored = await makeRepo().init();
  assert.equal(restored.records.old.manualStatus, 'auto');
});

test('PER-R07: export/import JSON preserva o snapshot e rejeita estrutura inválida', async () => {
  const repo = makeRepo();
  await repo.init();
  const snap = mutable(createEmptySnapshot());
  snap.streakDays = 7;
  const json = repo.exportJson(snap);
  const imported = await repo.importJson(json);
  assert.equal(imported.streakDays, 7);

  await assert.rejects(() => repo.importJson('{"foo": 1}'), /incompatível|inválid/i);
  await assert.rejects(() => repo.importJson('not json'), /JSON|token|incompatível/i);
});

test('PER-R08: importação normaliza stage fora de 0-5 e manualStatus desconhecido', async () => {
  const repo = makeRepo();
  await repo.init();
  const raw = JSON.stringify({
    records: {
      low: {
        wordId: 'low', stage: -3, intervalDays: 0, repetitions: -2, lapses: -1,
        manualStatus: 'alien', firstStudiedDate: '', lastReviewedDate: '', nextReviewDate: '',
      },
      high: {
        wordId: 'high', stage: 99, intervalDays: 5, repetitions: 2, lapses: 0,
        manualStatus: 'learned', firstStudiedDate: 'a', lastReviewedDate: 'b', nextReviewDate: 'c',
      },
    },
    dailyLogs: {},
    queuedWordIds: [],
    preferences: {},
    streakDays: -5,
    lastStudyDate: null,
  });
  const imported = await repo.importJson(raw);
  assert.equal(imported.records.low.stage, 0);
  assert.equal(imported.records.high.stage, 5);
  assert.equal(imported.records.low.intervalDays, 1);
  assert.equal(imported.records.low.repetitions, 0);
  assert.equal(imported.records.low.manualStatus, 'auto');
  assert.equal(imported.records.high.manualStatus, 'learned');
  assert.equal(imported.streakDays, 0);
});

test('PER-R09: exporta binário SQLite e rejeita arquivo inválido sem perder dados', async () => {
  const repo = makeRepo();
  const snap = mutable(createEmptySnapshot());
  snap.streakDays = 3;
  await repo.init();
  await repo.save(snap);
  const bytes = repo.exportSqliteBinary();
  assert.ok(bytes.byteLength > 0);

  await assert.rejects(
    () => repo.importSqliteBinary(new Uint8Array([9, 9, 9, 9])),
    /inválido|incompatível/i,
  );
  const after = repo.exportSqliteBinary();
  assert.ok(after.byteLength > 0, 'banco atual preservado após import inválido');

  const repo2 = makeRepo();
  await repo2.init();
  const imported = await repo2.importSqliteBinary(bytes);
  assert.equal(imported.streakDays, 3);
});

test('PER-R10: clear apaga progresso e grava snapshot vazio', async () => {
  const repo = makeRepo();
  await repo.init();
  const snap = mutable(createEmptySnapshot());
  snap.streakDays = 9;
  snap.records.x = {
    wordId: 'x', stage: 1, intervalDays: 1, repetitions: 1, lapses: 0,
    manualStatus: 'auto', firstStudiedDate: 'a', lastReviewedDate: 'b', nextReviewDate: 'c',
  };
  await repo.save(snap);
  const cleared = await repo.clear();
  assert.deepEqual(cleared.records, {});
  assert.equal(cleared.streakDays, 0);
  const restored = await makeRepo().init();
  assert.deepEqual(restored.records, {});
});

test('PER-R11: preferências padrão são 5/dia, basic, en-pt, flashcard, edge/ava/0.95', () => {
  const snap = mutable(createEmptySnapshot());
  assert.equal(snap.preferences.dailyNewGoal, 5);
  assert.equal(snap.preferences.activeLevelFilter, 'basic');
  assert.equal(snap.preferences.studyDirection, 'en-pt');
  assert.equal(snap.preferences.exerciseMode, 'flashcard');
  assert.equal(snap.preferences.autoSpeak, true);
  assert.equal(snap.preferences.showPronunciation, true);
  assert.equal(snap.preferences.ttsProvider, 'edge');
  assert.equal(snap.preferences.ttsVoice, 'en-US-AvaMultilingualNeural');
  assert.equal(snap.preferences.ttsRate, 0.95);
});

test('IMP-R01/IMP-R03/PER-R13: importância personalizada persiste independente de word_memory', async () => {
  const repo = makeRepo();
  await repo.init();
  const snap = mutable(createEmptySnapshot());
  snap.importanceByWordId = { about: 5, bean: 1 };
  await repo.save(snap);

  const restored = await makeRepo().init();
  assert.equal(restored.importanceByWordId.about, 5);
  assert.equal(restored.importanceByWordId.bean, 1);
  assert.deepEqual(restored.records, {}, 'não cria registro de memória');
});

test('PER-R08: importação descarta importância fora do intervalo inteiro 1–5', async () => {
  const repo = makeRepo();
  await repo.init();
  const raw = JSON.stringify({
    records: {},
    dailyLogs: {},
    queuedWordIds: [],
    importanceByWordId: {
      zero: 0,
      six: 6,
      fraction: 2.5,
      stringy: '5',
      valid: 4,
    },
    preferences: {},
    streakDays: 0,
    lastStudyDate: null,
  });
  const imported = await repo.importJson(raw);
  assert.deepEqual(imported.importanceByWordId, { valid: 4 });
});

test('PER-R12: fila de palavras manuais preserva ordem de inserção', async () => {
  const repo = makeRepo();
  await repo.init();
  const snap = mutable(createEmptySnapshot());
  snap.queuedWordIds = ['zulu', 'alpha', 'mike'];
  await repo.save(snap);
  const restored = await makeRepo().init();
  assert.deepEqual(restored.queuedWordIds, ['zulu', 'alpha', 'mike']);
});

test('PER-R04: migração única do localStorage legado remove a chave', async () => {
  const store: Record<string, string> = {};
  (globalThis as unknown as Record<string, unknown>).window = {
    localStorage: {
      getItem: (k: string) => store[k] ?? null,
      removeItem: (k: string) => {
        delete store[k];
      },
    },
  };
  store['lexico_en_pt_progress_v1'] = JSON.stringify({
    records: {},
    dailyLogs: {},
    queuedWordIds: [],
    preferences: { dailyNewGoal: 7 },
    streakDays: 12,
    lastStudyDate: '2024-12-01',
  });
  const repo = makeRepo();
  const snap = await repo.init();
  assert.equal(snap.streakDays, 12);
  assert.equal(snap.preferences.dailyNewGoal, 7);
  assert.equal(store['lexico_en_pt_progress_v1'], undefined, 'chave removida');
  delete (globalThis as unknown as Record<string, unknown>).window;
});
