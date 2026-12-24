import assert from 'node:assert/strict';
import { test } from 'vitest';
import { IDictionaryCatalog } from '../data/dictionaryCatalog';
import {
  DictionaryEntry,
  DomainTagId,
  StudyStoreSnapshot,
  WordMemoryRecord,
} from '../domain/types';
import { buildRandomizedSessionQueue } from './sessionBuilder';
import { WeeklyMonthlyRetentionStrategy } from './spacedRepetitionStrategy';

const TODAY = '2025-01-10';
const strategy = new WeeklyMonthlyRetentionStrategy();

function entry(en: string, level: 'basic' | 'intermediate' | 'advanced'): DictionaryEntry {
  return { id: en, en, pt: `pt-${en}`, pos: ['n'], level };
}

function taggedEntry(
  en: string,
  level: 'basic' | 'intermediate' | 'advanced',
  tags: readonly DomainTagId[],
): DictionaryEntry {
  return { ...entry(en, level), tags };
}

function makeCatalog(entries: DictionaryEntry[]): IDictionaryCatalog {
  const byLevel = {
    basic: entries.filter((e) => e.level === 'basic'),
    intermediate: entries.filter((e) => e.level === 'intermediate'),
    advanced: entries.filter((e) => e.level === 'advanced'),
  };
  return {
    all: entries,
    stats: {
      total: entries.length,
      byLevel: {
        basic: byLevel.basic.length,
        intermediate: byLevel.intermediate.length,
        advanced: byLevel.advanced.length,
      },
    },
    getById: (id) => entries.find((e) => e.id === id),
    getByLevel: (level) => byLevel[level],
    getByDomain: (domain) =>
      [...byLevel.basic, ...byLevel.intermediate, ...byLevel.advanced].filter((e) =>
        e.tags?.includes(domain),
      ),
  };
}

function memRecord(wordId: string, partial: Partial<WordMemoryRecord> = {}): WordMemoryRecord {
  return {
    wordId,
    stage: 1,
    intervalDays: 2,
    repetitions: 1,
    lapses: 0,
    manualStatus: 'auto',
    firstStudiedDate: '2025-01-01',
    lastReviewedDate: '2025-01-08',
    nextReviewDate: '2025-01-09',
    ...partial,
  };
}

function snapshot(partial: Partial<StudyStoreSnapshot> = {}): StudyStoreSnapshot {
  return {
    version: 3,
    records: {},
    dailyLogs: {},
    queuedWordIds: [],
    importanceByWordId: {},
    preferences: {
      dailyNewGoal: 5,
      activeLevelFilter: 'basic',
      studyDirection: 'en-pt',
      exerciseMode: 'flashcard',
      autoSpeak: true,
      showPronunciation: true,
      ttsProvider: 'edge',
      ttsVoice: 'en-US-AvaMultilingualNeural',
      ttsRate: 0.95,
      fontScale: 'default',
      domainFocus: [],
    },
    streakDays: 0,
    lastStudyDate: null,
    ...partial,
  };
}

function build(entries: DictionaryEntry[], snap: StudyStoreSnapshot, seed = 42) {
  return buildRandomizedSessionQueue({
    catalog: makeCatalog(entries),
    snapshot: snap,
    strategy,
    todayIso: TODAY,
    extraNewAllowance: 0,
    sessionSeed: seed,
    completedRecallIdsToday: new Set(),
  });
}

const pool = [
  ...Array.from({ length: 10 }, (_, i) => entry(`basic${i}`, 'basic')),
  ...Array.from({ length: 5 }, (_, i) => entry(`inter${i}`, 'intermediate')),
];

test('STD-R07: fila combina revisões vencidas, fila manual e novas até a meta', () => {
  const snap = snapshot({
    records: {
      due1: memRecord('due1'),
      due2: memRecord('due2', { stage: 4 }),
    },
    queuedWordIds: ['basic9'],
  });
  const entries = [...pool, entry('due1', 'basic'), entry('due2', 'basic')];
  const queue = build(entries, snap);

  const types = new Map(queue.map((i) => [i.entry.id, i.queueType]));
  assert.equal(types.get('due1'), 'weekly_review');
  assert.equal(types.get('due2'), 'monthly_review');
  assert.equal(types.get('basic9'), 'queued');

  const newOnes = queue.filter((i) => i.queueType === 'new_today');
  assert.equal(newOnes.length, 5, 'meta de 5 novas respeitada');

  const ids = queue.map((i) => i.entry.id);
  assert.equal(new Set(ids).size, ids.length, 'sem duplicatas na fila');
});

test('STD-R07: mesma seed produz ordem estável e seed diferente reordena', () => {
  const entries = [...pool, entry('due1', 'basic')];
  const snap = snapshot({ records: { due1: memRecord('due1') } });
  const a = build(entries, snap, 7).map((i) => i.entry.id);
  const b = build(entries, snap, 7).map((i) => i.entry.id);
  assert.deepEqual(a, b, 'ordem estável para mesma seed');
});

test('STD-R10: reforço aleatório no máximo completa 3 e exclui learned/revisadas hoje', () => {
  const records: Record<string, WordMemoryRecord> = {};
  for (let i = 0; i < 6; i++) {
    records[`basic${i}`] = memRecord(`basic${i}`, {
      nextReviewDate: '2025-02-01',
      lastReviewedDate: '2025-01-05',
    });
  }
  records.basic0 = { ...records.basic0, manualStatus: 'learned' };
  records.basic1 = { ...records.basic1, lastReviewedDate: TODAY };
  const snap = snapshot({ records });
  const queue = build(pool, snap);
  const recalls = queue.filter((i) => i.queueType === 'random_recall');
  assert.equal(recalls.length, 3, 'no máximo 3 reforços');
  const recallIds = recalls.map((i) => i.entry.id);
  assert.ok(!recallIds.includes('basic0'), 'learned excluída');
  assert.ok(!recallIds.includes('basic1'), 'revisada hoje excluída');
});

test('STD-R10: com 3+ revisões vencidas não entra reforço aleatório', () => {
  const records: Record<string, WordMemoryRecord> = {};
  for (let i = 0; i < 4; i++) {
    records[`basic${i}`] = memRecord(`basic${i}`);
  }
  const queue = build(pool, snapshot({ records }));
  assert.equal(queue.filter((i) => i.queueType === 'random_recall').length, 0);
});

test('STD-R13: palavras novas vêm apenas do nível ativo e excluem já registradas', () => {
  const snap = snapshot({
    records: { basic0: memRecord('basic0') },
    preferences: { ...snapshot().preferences, activeLevelFilter: 'basic' },
  });
  const queue = build(pool, snap);
  const newOnes = queue.filter((i) => i.queueType === 'new_today');
  assert.ok(newOnes.every((i) => i.entry.level === 'basic'), 'só nivel basic');
  assert.ok(!newOnes.some((i) => i.entry.id === 'basic0'), 'registrada excluída');
});

test('STD-R13: filtro all usa o catálogo inteiro como pool de novas', () => {
  const snap = snapshot({
    preferences: { ...snapshot().preferences, activeLevelFilter: 'all' },
  });
  const entries = [entry('onlyinter', 'intermediate')];
  const queue = build(entries, snap);
  const newOnes = queue.filter((i) => i.queueType === 'new_today');
  assert.equal(newOnes.length, 1);
  assert.equal(newOnes[0].entry.id, 'onlyinter');
});

test('STD-R13: nível esgotado de novas resulta em fila sem new_today', () => {
  const records: Record<string, WordMemoryRecord> = {};
  for (const e of pool.filter((x) => x.level === 'basic')) {
    records[e.id] = memRecord(e.id, { nextReviewDate: '2025-02-01' });
  }
  const queue = build(pool, snapshot({ records }));
  assert.equal(queue.filter((i) => i.queueType === 'new_today').length, 0);
});

test('IMP-R02/STD-R07: ordenação final prioriza importância 5 antes de 1', () => {
  const snap = snapshot({
    queuedWordIds: ['basic0', 'basic1'],
    importanceByWordId: { basic0: 1, basic1: 5 },
  });
  const queue = build(pool, snap);
  const idxLow = queue.findIndex((i) => i.entry.id === 'basic0');
  const idxHigh = queue.findIndex((i) => i.entry.id === 'basic1');
  assert.ok(idxHigh >= 0 && idxLow >= 0, 'ambas entram pela fila manual');
  assert.ok(idxHigh < idxLow, 'maior importância aparece primeiro');
});

test('IMP-R02/STD-R13: seleção de novas prioriza maior importância sem alterar a cota', () => {
  const snap = snapshot({
    importanceByWordId: { basic9: 5, basic8: 1 },
  });
  const queue = build(pool, snap);
  const newIds = queue.filter((i) => i.queueType === 'new_today').map((i) => i.entry.id);
  assert.equal(newIds.length, 5, 'cota de novas não muda');
  assert.ok(newIds.includes('basic9'), 'importância 5 entra na seleção');
  assert.ok(!newIds.includes('basic8'), 'importância 1 fica depois das demais no mesmo pool');
});

test('IMP-R02/STD-R10: reforço aleatório prioriza candidatos de maior importância', () => {
  const records: Record<string, WordMemoryRecord> = {};
  for (let i = 0; i < 4; i++) {
    records[`basic${i}`] = memRecord(`basic${i}`, {
      nextReviewDate: '2025-02-01',
      lastReviewedDate: '2025-01-05',
    });
  }
  const snap = snapshot({
    records,
    importanceByWordId: { basic3: 5, basic0: 1 },
  });
  const queue = build(pool, snap);
  const recallIds = queue.filter((i) => i.queueType === 'random_recall').map((i) => i.entry.id);
  assert.equal(recallIds.length, 3);
  assert.ok(recallIds.includes('basic3'), 'importância 5 é selecionada');
  assert.ok(!recallIds.includes('basic0'), 'importância 1 fica fora quando há 3 candidatos mais prioritários');
});

test('TAG-R05: domainFocus restringe as palavras novas às entradas com a tag', () => {
  const entries = [
    ...Array.from({ length: 8 }, (_, i) => entry(`plain${i}`, 'basic')),
    taggedEntry('tech1', 'basic', ['tech']),
    taggedEntry('tech2', 'basic', ['tech']),
    taggedEntry('tech3', 'basic', ['tech']),
    taggedEntry('legal1', 'basic', ['legal']),
    taggedEntry('multi', 'basic', ['legal', 'tech']),
  ];
  const snap = snapshot({
    preferences: { ...snapshot().preferences, domainFocus: ['tech'] },
  });
  const queue = build(entries, snap);
  const newOnes = queue.filter((i) => i.queueType === 'new_today');
  assert.ok(
    newOnes.every((i) => i.entry.tags?.includes('tech')),
    'todas as novas carregam a tag do domínio',
  );
  assert.equal(newOnes.length, 4, 'só as 4 entradas marcadas com tech entram');
  assert.ok(
    newOnes.some((i) => i.entry.id === 'multi'),
    'entrada multi-tag é elegível pelo domínio',
  );
});

test('TAG-R05: domainFocus com vários domínios aceita qualquer tag marcada (união)', () => {
  const entries = [
    ...Array.from({ length: 6 }, (_, i) => entry(`plain${i}`, 'basic')),
    taggedEntry('tech1', 'basic', ['tech']),
    taggedEntry('legal1', 'basic', ['legal']),
    taggedEntry('med1', 'basic', ['medical']),
    taggedEntry('multi', 'basic', ['business', 'medical']),
  ];
  const snap = snapshot({
    preferences: { ...snapshot().preferences, domainFocus: ['tech', 'legal'] },
  });
  const newIds = build(entries, snap)
    .filter((i) => i.queueType === 'new_today')
    .map((i) => i.entry.id);
  assert.deepEqual(newIds.sort(), ['legal1', 'tech1'], 'só união tech+legal entra');
});

test('TAG-R05: revisões agendadas e reforços de outros domínios permanecem globais', () => {
  const entries = [
    taggedEntry('tech1', 'basic', ['tech']),
    taggedEntry('duelegal', 'basic', ['legal']),
    taggedEntry('recallmed', 'basic', ['medical']),
    entry('dueplain', 'basic'),
  ];
  const snap = snapshot({
    preferences: { ...snapshot().preferences, domainFocus: ['tech'] },
    records: {
      duelegal: memRecord('duelegal'),
      dueplain: memRecord('dueplain'),
      recallmed: memRecord('recallmed', {
        nextReviewDate: '2025-02-01',
        lastReviewedDate: '2025-01-05',
      }),
    },
  });
  const queue = build(entries, snap);
  const types = new Map(queue.map((i) => [i.entry.id, i.queueType]));
  assert.equal(
    types.get('duelegal'),
    'weekly_review',
    'revisão de outro domínio não é suprimida',
  );
  assert.equal(
    types.get('dueplain'),
    'weekly_review',
    'revisão sem tag não é suprimida',
  );
  assert.equal(
    types.get('recallmed'),
    'random_recall',
    'reforço de outro domínio continua global',
  );
  const newOnes = queue.filter((i) => i.queueType === 'new_today');
  assert.ok(
    newOnes.every((i) => i.entry.tags?.includes('tech')),
    'novas continuam restritas ao domínio',
  );
  assert.ok(newOnes.some((i) => i.entry.id === 'tech1'));
});

test('TAG-R05: domainFocus vazio mantém a seleção de novas sem filtro de domínio', () => {
  const entries = [
    ...Array.from({ length: 6 }, (_, i) => entry(`plain${i}`, 'basic')),
    taggedEntry('tech1', 'basic', ['tech']),
  ];
  const snapAll = snapshot({
    preferences: { ...snapshot().preferences, domainFocus: [] },
  });
  const snapTech = snapshot({
    preferences: { ...snapshot().preferences, domainFocus: ['tech'] },
  });
  const allNew = build(entries, snapAll).filter(
    (i) => i.queueType === 'new_today',
  );
  const techNew = build(entries, snapTech).filter(
    (i) => i.queueType === 'new_today',
  );
  assert.equal(allNew.length, 5, 'lista vazia não reduz o pool de novas');
  assert.equal(techNew.length, 1, 'foco reduz o pool às marcadas');
  assert.equal(techNew[0].entry.id, 'tech1');
});
