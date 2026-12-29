import assert from 'node:assert/strict';
import { act, renderHook, waitFor } from '@testing-library/react';
import { test, vi } from 'vitest';

vi.mock('../services/driveSync', () => ({
  isDriveSyncEnabled: vi.fn(() => false),
  markLocalWrite: vi.fn(),
  pullIfNewer: vi.fn(async () => null),
  pushSnapshot: vi.fn(),
  pushNow: vi.fn(async () => {}),
  getDriveSyncStatus: vi.fn(() => ({
    enabled: false,
    syncing: false,
    lastSyncAt: null,
    lastError: null,
    primary: false,
    lastLocalWriteAt: null,
  })),
}));
import { IDictionaryCatalog } from '../data/dictionaryCatalog';
import {
  DictionaryEntry,
  StudyStoreSnapshot,
  WordMemoryRecord,
} from '../domain/types';
import {
  createEmptySnapshot,
  IAsyncStudyProgressRepository,
} from '../repositories/studyProgressRepository';
import { addDaysIso, getTodayIso } from '../services/dateUtils';
import { useStudyEngine } from './useStudyEngine';
import {
  isDriveSyncEnabled,
  markLocalWrite,
  pullIfNewer,
  pushNow,
  pushSnapshot,
} from '../services/driveSync';

function mutable<T>(o: T): { -readonly [K in keyof T]: T[K] } {
  return o as never;
}

function entry(en: string, level: 'basic' | 'intermediate' | 'advanced' = 'basic'): DictionaryEntry {
  return { id: en, en, pt: `pt-${en}`, pos: ['n'], level };
}

const entries = Array.from({ length: 12 }, (_, i) => entry(`w${i}`));
const catalog: IDictionaryCatalog = {
  all: entries,
  stats: { total: entries.length, byLevel: { basic: entries.length, intermediate: 0, advanced: 0 } },
  getById: (id) => entries.find((e) => e.id === id),
  getByLevel: () => entries,
  getByDomain: () => entries,
};

function mockRepo(initial?: StudyStoreSnapshot): IAsyncStudyProgressRepository & { saved: StudyStoreSnapshot[] } {
  const saved: StudyStoreSnapshot[] = [];
  return {
    saved,
    init: async () => initial ?? mutable(createEmptySnapshot()),
    save: async (s) => {
      saved.push(s);
    },
    clear: async () => mutable(createEmptySnapshot()),
    exportJson: () => '{}',
    importJson: async () => mutable(createEmptySnapshot()),
    exportSqliteBinary: () => new Uint8Array(),
    importSqliteBinary: async () => mutable(createEmptySnapshot()),
    getEngineInfo: () => ({ engine: 'sqlite-wasm', byteLength: 0, wordMemoryRows: 0, dailyLogRows: 0 }),
  };
}

async function setup(initial?: StudyStoreSnapshot) {
  const repo = mockRepo(initial);
  const utils = renderHook(() => useStudyEngine({ catalog, repository: repo }));
  await waitFor(() => assert.equal(utils.result.current.isReady, true));
  return { repo, ...utils };
}

function existingRecord(wordId: string, partial: Partial<WordMemoryRecord> = {}): WordMemoryRecord {
  const today = getTodayIso();
  return {
    wordId,
    stage: 1,
    intervalDays: 2,
    repetitions: 2,
    lapses: 0,
    manualStatus: 'auto',
    firstStudiedDate: addDaysIso(today, -3),
    lastReviewedDate: addDaysIso(today, -1),
    nextReviewDate: today,
    ...partial,
  };
}

test('STD-R08: revisão nunca consome cota de palavras novas; palavra nova consome', async () => {
  const { result } = await setup();

  act(() => result.current.submitReview('w0', 'good', 'new_today'));
  let log = result.current.snapshot.dailyLogs[getTodayIso()];
  assert.equal(log.newWordsStudied, 1);
  assert.equal(log.reviewsCompleted, 0);

  act(() => result.current.submitReview('w1', 'good', 'weekly_review'));
  log = result.current.snapshot.dailyLogs[getTodayIso()];
  assert.equal(log.newWordsStudied, 1, 'weekly_review não conta como nova');
  assert.equal(log.reviewsCompleted, 1);

  act(() => result.current.submitReview('w2', 'good', 'random_recall'));
  log = result.current.snapshot.dailyLogs[getTodayIso()];
  assert.equal(log.newWordsStudied, 1, 'random_recall não conta como nova');
  assert.equal(log.reviewsCompleted, 2);
});

test('STD-R09: reforço aleatório correto preserva data de revisão mais distante', async () => {
  const today = getTodayIso();
  const future = addDaysIso(today, 25);
  const initial = mutable(createEmptySnapshot());
  initial.records.w3 = existingRecord('w3', {
    stage: 4,
    intervalDays: 30,
    nextReviewDate: future,
  });
  const { result } = await setup(initial);

  // 'hard' recalcularia para +15 dias, encurtando a revisão mensal de +25: preserva a mais distante
  act(() => result.current.submitReview('w3', 'hard', 'random_recall'));
  const rec = result.current.snapshot.records.w3;
  assert.equal(rec.nextReviewDate, future, 'data mensal distante preservada');
  assert.equal(rec.stage, 4, 'stage preservado');
  assert.equal(rec.intervalDays, 30, 'intervalo preservado');

  act(() => result.current.submitReview('w3', 'forgot', 'random_recall'));
  const after = result.current.snapshot.records.w3;
  assert.equal(after.stage, 0, 'forgot agenda normalmente sem preservar');
});

test('STD-R11: streak incrementa em dias consecutivos e reinicia após intervalo', async () => {
  const today = getTodayIso();

  const consecutive = mutable(createEmptySnapshot());
  consecutive.streakDays = 4;
  consecutive.lastStudyDate = addDaysIso(today, -1);
  const c = await setup(consecutive);
  act(() => c.result.current.submitReview('w0', 'good', 'new_today'));
  assert.equal(c.result.current.snapshot.streakDays, 5);

  const gapped = mutable(createEmptySnapshot());
  gapped.streakDays = 9;
  gapped.lastStudyDate = addDaysIso(today, -4);
  const g = await setup(gapped);
  act(() => g.result.current.submitReview('w0', 'good', 'new_today'));
  assert.equal(g.result.current.snapshot.streakDays, 1);

  const sameDay = mutable(createEmptySnapshot());
  sameDay.streakDays = 3;
  sameDay.lastStudyDate = today;
  const s = await setup(sameDay);
  act(() => s.result.current.submitReview('w0', 'good', 'new_today'));
  assert.equal(s.result.current.snapshot.streakDays, 3, 'mesmo dia mantém streak');
});

test('STD-R12: extras aumentam a cota de novas somente na sessão em memória', async () => {
  const { result } = await setup();
  const before = result.current.sessionQueue.filter((i) => i.queueType === 'new_today').length;
  assert.equal(before, 5, 'meta padrão de 5');

  act(() => result.current.requestExtraWords(5));
  const after = result.current.sessionQueue.filter((i) => i.queueType === 'new_today').length;
  assert.equal(after, 10, 'cota da sessão aumenta em 5');
  assert.equal(result.current.snapshot.preferences.dailyNewGoal, 5, 'preferência persistida não muda');
});

test('STD-R14: direction/mode são preferências sem efeito no agendamento', async () => {
  const { result } = await setup();
  act(() => result.current.updatePreferences({ studyDirection: 'pt-en', exerciseMode: 'typing' }));
  assert.equal(result.current.snapshot.preferences.studyDirection, 'pt-en');
  assert.equal(result.current.snapshot.preferences.exerciseMode, 'typing');

  act(() => result.current.submitReview('w0', 'good', 'new_today'));
  const rec = result.current.snapshot.records.w0;
  assert.equal(rec.stage, 1, 'agendamento segue a estratégia normal');
  assert.equal(rec.intervalDays, 1);
});

test('IMP-R01/IMP-R03: definir importância não cria memória nem conta estudo; padrão 3 remove personalização', async () => {
  const { result } = await setup();

  act(() => result.current.setWordImportance('w0', 4));
  assert.equal(result.current.snapshot.importanceByWordId.w0, 4);
  assert.equal(result.current.snapshot.records.w0, undefined, 'não cria word_memory');
  assert.deepEqual(result.current.snapshot.dailyLogs, {}, 'não conta como estudo');

  act(() => result.current.setWordImportance('w0', 3));
  assert.equal(result.current.snapshot.importanceByWordId.w0, undefined, 'padrão 3 remove personalização');
});

test('IMP-R01/IMP-R03: alterar importância preserva registro de memória existente', async () => {
  const initial = mutable(createEmptySnapshot());
  initial.records.w1 = existingRecord('w1');
  const before = initial.records.w1;
  const { result } = await setup(initial);

  act(() => result.current.setWordImportance('w1', 5));
  assert.equal(result.current.snapshot.importanceByWordId.w1, 5);
  assert.deepEqual(result.current.snapshot.records.w1, before, 'registro SRS permanece intacto');
});

test('IMP-R05: alterar importância da palavra atual não troca o card exibido', async () => {
  const { result } = await setup();
  const currentId = result.current.sessionQueue[0]?.entry.id;
  assert.ok(currentId, 'há uma palavra atual na sessão');

  act(() => result.current.setWordImportance(currentId, 1));

  assert.equal(
    result.current.sessionQueue[0]?.entry.id,
    currentId,
    'a palavra atual permanece no topo ao registrar importância',
  );
});

test('IMP-R05: após responder, a estabilização não impede o avanço normal', async () => {
  const { result } = await setup();
  const currentId = result.current.sessionQueue[0]?.entry.id;
  assert.ok(currentId, 'há uma palavra atual na sessão');

  act(() => result.current.setWordImportance(currentId, 1));
  assert.equal(result.current.sessionQueue[0]?.entry.id, currentId);

  act(() => result.current.submitReview(currentId, 'good', 'new_today'));
  assert.notEqual(
    result.current.sessionQueue[0]?.entry.id,
    currentId,
    'responder libera a fila para avançar normalmente',
  );
});

test('IMP-R05/STD-R12: preservar o card atual não infla a cota visível de novas', async () => {
  const { result } = await setup();
  const currentId = result.current.sessionQueue[0]?.entry.id;
  assert.ok(currentId, 'há uma palavra atual na sessão');
  const beforeNewCount = result.current.sessionQueue.filter(
    (item) => item.queueType === 'new_today',
  ).length;

  act(() => result.current.setWordImportance(currentId, 1));

  assert.equal(result.current.sessionQueue[0]?.entry.id, currentId);
  assert.equal(
    result.current.sessionQueue.filter((item) => item.queueType === 'new_today').length,
    beforeNewCount,
    'preservar o card não adiciona uma nova extra à sessão',
  );
});

test('SYN-R03: snapshot remoto mais novo é importado na inicialização', async () => {
  const remoteSnapshot = {
    ...mutable(createEmptySnapshot()),
    streakDays: 42,
  };
  vi.mocked(isDriveSyncEnabled).mockReturnValue(true);
  vi.mocked(pullIfNewer).mockResolvedValue(remoteSnapshot);

  const repo = mockRepo();
  const imported: string[] = [];
  repo.importJson = async (raw: string) => {
    imported.push(raw);
    return JSON.parse(raw) as StudyStoreSnapshot;
  };

  const utils = renderHook(() =>
    useStudyEngine({ catalog, repository: repo }),
  );
  await waitFor(() => assert.equal(utils.result.current.isReady, true));

  assert.equal(imported.length, 1, 'remoto mais novo dispara importJson');
  assert.equal(
    utils.result.current.snapshot.streakDays,
    42,
    'estado local passa a refletir o merge com o remoto',
  );
  vi.mocked(isDriveSyncEnabled).mockReturnValue(false);
  vi.mocked(pullIfNewer).mockResolvedValue(null);
});

test('SYN-R10: merge no init une registros dos dois lados sem perder o local', async () => {
  const local = mutable(createEmptySnapshot());
  local.records = {
    w0: existingRecord('w0', { stage: 5, repetitions: 9 }),
  };
  const remoteSnapshot = {
    ...mutable(createEmptySnapshot()),
    records: {
      w0: existingRecord('w0', { stage: 1, repetitions: 1 }),
      w1: existingRecord('w1', { stage: 3 }),
    },
    streakDays: 7,
  };
  vi.mocked(isDriveSyncEnabled).mockReturnValue(true);
  vi.mocked(pullIfNewer).mockResolvedValue(remoteSnapshot);

  const repo = mockRepo(local);
  repo.importJson = async (raw: string) =>
    JSON.parse(raw) as StudyStoreSnapshot;
  const utils = renderHook(() =>
    useStudyEngine({ catalog, repository: repo }),
  );
  await waitFor(() => assert.equal(utils.result.current.isReady, true));

  const records = utils.result.current.snapshot.records;
  assert.equal(records.w0.stage, 5, 'registro local mais avançado vence');
  assert.equal(records.w1.stage, 3, 'registro novo do remoto entra no merge');
  assert.equal(utils.result.current.snapshot.streakDays, 7);
  assert.ok(
    vi.mocked(pushNow).mock.calls.length >= 1,
    'push convergente sobe a união ao Drive',
  );
  vi.mocked(isDriveSyncEnabled).mockReturnValue(false);
  vi.mocked(pullIfNewer).mockResolvedValue(null);
  vi.mocked(pushNow).mockClear();
});

test('SYN-R11: voltar à aba com sync ativa dispara pull e merge automático', async () => {
  const remoteSnapshot = {
    ...mutable(createEmptySnapshot()),
    streakDays: 21,
  };
  vi.mocked(isDriveSyncEnabled).mockReturnValue(true);
  vi.mocked(pullIfNewer).mockResolvedValue(null);

  const repo = mockRepo();
  repo.importJson = async (raw: string) =>
    JSON.parse(raw) as StudyStoreSnapshot;
  const utils = renderHook(() =>
    useStudyEngine({ catalog, repository: repo }),
  );
  await waitFor(() => assert.equal(utils.result.current.isReady, true));

  vi.mocked(pullIfNewer).mockResolvedValue(remoteSnapshot);
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await waitFor(() =>
    assert.equal(
      utils.result.current.snapshot.streakDays,
      21,
      'merge automático aplica o remoto ao voltar ao app',
    ),
  );

  vi.mocked(isDriveSyncEnabled).mockReturnValue(false);
  vi.mocked(pullIfNewer).mockResolvedValue(null);
});

test('SYN-R02: cada save local carimba e agenda o push pro Drive', async () => {
  const { result } = await setup();
  vi.mocked(markLocalWrite).mockClear();
  vi.mocked(pushSnapshot).mockClear();

  await act(async () => {
    result.current.submitReview('w0', 'good', 'new_today');
  });

  assert.ok(vi.mocked(markLocalWrite).mock.calls.length >= 1);
  assert.ok(vi.mocked(pushSnapshot).mock.calls.length >= 1);
  assert.equal(
    vi.mocked(pushSnapshot).mock.calls.at(-1)?.[0],
    result.current.snapshot,
    'push recebe o snapshot recém-salvo',
  );
});

test('PRC-R01: treino do dia reúne fila pendente + registros tocados hoje, sem duplicatas', async () => {
  const today = getTodayIso();
  const initial = mutable(createEmptySnapshot());
  initial.records.w8 = existingRecord('w8', { lastReviewedDate: today });
  initial.records.w9 = existingRecord('w9', {
    lastReviewedDate: addDaysIso(today, -1),
    nextReviewDate: addDaysIso(today, 5),
    manualStatus: 'learned',
  });
  const { result } = await setup(initial);

  assert.ok(result.current.practicableCount >= 6);
  assert.equal(result.current.practice, null);

  act(() => result.current.startPractice());
  const session = result.current.practice!;
  assert.equal(session.index, 0);
  assert.equal(session.round, 1);
  const ids = session.items.map((item) => item.entry.id);
  assert.ok(ids.includes('w8'), 'registro revisado hoje entra no treino');
  assert.ok(!ids.includes('w9'), 'registro de ontem fica fora');
  assert.equal(new Set(ids).size, ids.length, 'sem duplicatas');

  act(() => result.current.endPractice());
  assert.equal(result.current.practice, null);
  act(() => result.current.startPractice());
  assert.equal(result.current.practice!.round, 2, 'nova rodada usa nova seed');
});

test('PRC-R02: avançar no treino não altera registros, logs, streak, fila nem repositório', async () => {
  const { result, repo } = await setup();
  const recordsBefore = JSON.stringify(result.current.snapshot.records);
  const queueBefore = result.current.sessionQueue
    .map((item) => item.entry.id)
    .join(',');
  const savesBefore = repo.saved.length;

  act(() => result.current.startPractice());
  const total = result.current.practice!.items.length;
  for (let i = 0; i < total; i++) act(() => result.current.advancePractice());

  assert.equal(result.current.practice!.index, total, 'índice para no fim');
  assert.equal(
    JSON.stringify(result.current.snapshot.records),
    recordsBefore,
  );
  assert.equal(result.current.snapshot.dailyLogs[getTodayIso()], undefined);
  assert.equal(result.current.snapshot.streakDays, 0);
  assert.equal(
    result.current.sessionQueue.map((item) => item.entry.id).join(','),
    queueBefore,
    'fila diária intacta após o treino',
  );
  assert.equal(repo.saved.length, savesBefore, 'nada persistido');
});
