import assert from 'node:assert/strict';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, test, vi } from 'vitest';
import { createElement } from 'react';
import { IDictionaryCatalog } from '../data/dictionaryCatalog';
import {
  DictionaryEntry,
  StudyPreferences,
  StudySessionItem,
  WordMemoryRecord,
} from '../domain/types';
import { StudyMetrics } from '../hooks/useStudyEngine';
import { WeeklyMonthlyRetentionStrategy } from '../services/spacedRepetitionStrategy';
import { speechService } from '../services/speechService';
import { DEFAULT_PREFERENCES } from '../repositories/studyProgressRepository';
import { setAuthState } from '../services/authService';
import {
  __resetDriveSyncForTests,
  enableDriveSync,
  getDriveSyncStatus,
} from '../services/driveSync';
import { DictionaryView } from './DictionaryView';
import { RetentionView } from './RetentionView';
import { SettingsView } from './SettingsView';
import { StudyWorkspace } from './StudyWorkspace';
import { WordEnrichment, WordSynonyms } from './WordEnrichment';

const strategy = new WeeklyMonthlyRetentionStrategy();
const TODAY = '2025-01-10';

afterEach(cleanup);

function entry(en: string): DictionaryEntry {
  return { id: en, en, pt: `pt-${en}`, pos: ['n'], level: 'basic' };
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
    getByDomain: (domain) => entries.filter((e) => e.tags?.includes(domain)),
  };
}

const noop = () => {};

test('LEX-R06: dicionário pagina de 50 em 50 com contagem de resultados', () => {
  const entries = Array.from({ length: 120 }, (_, i) => entry(`w${String(i).padStart(3, '0')}`));
  const { container } = render(
    createElement(DictionaryView, {
      catalog: makeCatalog(entries),
      records: {},
      queuedWordIds: [],
      reviewLaterCount: 0,
      strategy,
      todayIso: TODAY,
      onQueueWord: noop,
      onRemoveQueuedWord: noop,
      onToggleLearned: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onGoToStudy: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
    }),
  );
  const text = container.textContent ?? '';
  assert.ok(text.includes('120'), 'contagem total exibida');
  assert.ok(text.includes('w000'), 'primeira entrada visível');
  assert.ok(!text.includes('w050'), 'entrada 51 fora da primeira página');
});

function metrics(): StudyMetrics {
  const byLevel = {
    basic: { level: 'basic' as const, total: 1, studied: 0, weekly: 0, monthly: 0, mastered: 0 },
    intermediate: { level: 'intermediate' as const, total: 0, studied: 0, weekly: 0, monthly: 0, mastered: 0 },
    advanced: { level: 'advanced' as const, total: 0, studied: 0, weekly: 0, monthly: 0, mastered: 0 },
  };
  return {
    totalCatalog: 1,
    totalStudied: 0,
    weeklyCount: 0,
    monthlyCount: 0,
    masteredCount: 0,
    learnedManualCount: 0,
    reviewLaterCount: 0,
    dueWeeklyCount: 0,
    dueMonthlyCount: 0,
    newStudiedToday: 0,
    reviewsToday: 0,
    dailyNewGoal: 5,
    streakDays: 0,
    byLevel,
    forecastNext30Days: [],
  };
}

function renderWorkspace(showPronunciation: boolean) {
  const item: StudySessionItem = { entry: entry('about'), record: null, queueType: 'new_today' };
  const preferences: StudyPreferences = {
    ...DEFAULT_PREFERENCES,
    showPronunciation,
    autoSpeak: false,
  };
  return render(
    createElement(StudyWorkspace, {
      sessionQueue: [item],
      metrics: metrics(),
      preferences,
      strategy,
      todayIso: TODAY,
      onSubmitReview: noop,
      onMarkAsKnown: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onReshuffleSession: noop,
      onUpdatePreferences: noop,
      onRequestExtraWords: noop,
      onOpenDictionary: noop,
      onOpenSettings: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
      practicableCount: 0,
      practice: null,
      onStartPractice: noop,
      onAdvancePractice: noop,
      onEndPractice: noop,
    }),
  );
}

test('ENR-R02/ENR-UC01: card de estudo mostra definição antes das 3 frases e omite seção sem enriquecimento', () => {
  const enriched: DictionaryEntry = {
    id: 'cat',
    en: 'cat',
    pt: 'gato',
    pos: ['n'],
    level: 'basic',
    enrichment: {
      wordId: 'cat',
      definition: 'a small furry animal kept as a pet',
      examples: ['The cat sleeps.', 'My cat likes fish.', 'A cat ran past me.'],
    },
  };
  const item: StudySessionItem = { entry: enriched, record: null, queueType: 'new_today' };
  const view = render(
    createElement(StudyWorkspace, {
      sessionQueue: [item],
      metrics: metrics(),
      preferences: { ...DEFAULT_PREFERENCES, autoSpeak: false },
      strategy,
      todayIso: TODAY,
      onSubmitReview: noop,
      onMarkAsKnown: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onReshuffleSession: noop,
      onUpdatePreferences: noop,
      onRequestExtraWords: noop,
      onOpenDictionary: noop,
      onOpenSettings: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
      practicableCount: 0,
      practice: null,
      onStartPractice: noop,
      onAdvancePractice: noop,
      onEndPractice: noop,
    }),
  );
  const text = view.container.textContent ?? '';
  // ENR-R05: definição começa mascarada; frases já visíveis
  const reveal = view.getByLabelText('Revelar definição em inglês');
  assert.ok(!text.includes('a small furry animal kept as a pet'), 'definição real não aparece antes do toque');
  assert.ok(reveal.textContent?.includes('•••'), 'definição mascarada com bullets');
  assert.ok(text.includes('The cat sleeps.'), 'frase 1 visível');
  assert.ok(text.includes('A cat ran past me.'), 'frase 3 visível');
  fireEvent.click(reveal);
  const revealedText = view.container.textContent ?? '';
  assert.ok(revealedText.includes('a small furry animal kept as a pet'), 'definição visível após toque');
  assert.equal(view.queryByLabelText('Revelar definição em inglês'), null, 'botão some após revelar');
  assert.ok(
    revealedText.indexOf('a small furry animal') < revealedText.indexOf('The cat sleeps.'),
    'definição vem antes das frases',
  );
  view.unmount();

  const plain = renderWorkspace(false);
  assert.ok(!(plain.container.textContent ?? '').includes('Definição'), 'sem seção sem enriquecimento');
});

test('ENR-R05/ENR-R06: definição e traduções voltam mascaradas ao trocar a palavra de estudo', () => {
  const first: DictionaryEntry = {
    id: 'cat',
    en: 'cat',
    pt: 'gato',
    pos: ['n'],
    level: 'basic',
    enrichment: {
      wordId: 'cat',
      definition: 'first definition',
      examples: ['First cat example.', 'Second cat example.', 'Third cat example.'],
      examplesPt: ['Primeira frase com gato.', 'Segunda frase com gato.', 'Terceira frase com gato.'],
    },
  };
  const second: DictionaryEntry = {
    id: 'dog',
    en: 'dog',
    pt: 'cachorro',
    pos: ['n'],
    level: 'basic',
    enrichment: {
      wordId: 'dog',
      definition: 'second definition',
      examples: ['First dog example.', 'Second dog example.', 'Third dog example.'],
      examplesPt: ['Primeira frase com cachorro.', 'Segunda frase com cachorro.', 'Terceira frase com cachorro.'],
    },
  };
  const firstItem: StudySessionItem = { entry: first, record: null, queueType: 'new_today' };
  const secondItem: StudySessionItem = { entry: second, record: null, queueType: 'new_today' };
  const sharedProps = {
    metrics: metrics(),
    preferences: { ...DEFAULT_PREFERENCES, autoSpeak: false },
    strategy,
    todayIso: TODAY,
    onSubmitReview: noop,
    onMarkAsKnown: noop,
    onToggleReviewLater: noop,
    onStudyReviewLater: noop,
    onReshuffleSession: noop,
    onUpdatePreferences: noop,
    onRequestExtraWords: noop,
    onOpenDictionary: noop,
    onOpenSettings: noop,
    importanceByWordId: {},
    onSetWordImportance: noop,
    practicableCount: 0,
    practice: null,
    onStartPractice: noop,
    onAdvancePractice: noop,
    onEndPractice: noop,
  };
  const view = render(
    createElement(StudyWorkspace, { ...sharedProps, sessionQueue: [firstItem] }),
  );

  fireEvent.click(view.getByLabelText('Revelar definição em inglês'));
  fireEvent.click(view.getByLabelText('Revelar tradução da frase 1'));
  assert.equal(view.queryByLabelText('Revelar definição em inglês'), null, 'definição revelada');
  assert.equal(view.queryByLabelText('Revelar tradução da frase 1'), null, 'tradução revelada');

  view.rerender(
    createElement(StudyWorkspace, { ...sharedProps, sessionQueue: [secondItem] }),
  );

  const resetText = view.container.textContent ?? '';
  assert.ok(
    view.queryByLabelText('Revelar definição em inglês'),
    'definição volta mascarada na próxima palavra',
  );
  assert.ok(!resetText.includes('second definition'), 'definição da próxima palavra não vem revelada');
  assert.ok(
    view.queryByLabelText('Revelar tradução da frase 1'),
    'tradução volta mascarada na próxima palavra',
  );
  assert.ok(!resetText.includes('Primeira frase com cachorro.'), 'tradução da próxima palavra não vem revelada');
});

test('ENR-R05/ENR-R06: WordEnrichment reseta máscaras ao trocar wordId sem remontar', () => {
  const first = {
    wordId: 'cat',
    definition: 'first definition',
    examples: ['First cat example.', 'Second cat example.', 'Third cat example.'] as [string, string, string],
    examplesPt: ['Primeira frase com gato.', 'Segunda frase com gato.', 'Terceira frase com gato.'] as [string, string, string],
  };
  const second = {
    wordId: 'dog',
    definition: 'second definition',
    examples: ['First dog example.', 'Second dog example.', 'Third dog example.'] as [string, string, string],
    examplesPt: ['Primeira frase com cachorro.', 'Segunda frase com cachorro.', 'Terceira frase com cachorro.'] as [string, string, string],
  };
  const view = render(createElement(WordEnrichment, { enrichment: first }));

  fireEvent.click(view.getByLabelText('Revelar definição em inglês'));
  fireEvent.click(view.getByLabelText('Revelar tradução da frase 1'));
  assert.ok((view.container.textContent ?? '').includes('first definition'));

  view.rerender(createElement(WordEnrichment, { enrichment: second }));

  const text = view.container.textContent ?? '';
  assert.ok(view.getByLabelText('Revelar definição em inglês'), 'definição volta a ter botão de revelação');
  assert.ok(view.getByLabelText('Revelar tradução da frase 1'), 'tradução volta a ter botão de revelação');
  assert.ok(!text.includes('second definition'), 'definição da nova palavra não vem revelada');
  assert.ok(!text.includes('Primeira frase com cachorro.'), 'tradução da nova palavra não vem revelada');
});

test('botão de áudio mostra spinner até a promise do speechService resolver', async () => {
  Object.defineProperty(window, 'speechSynthesis', {
    value: {},
    configurable: true,
  });
  let resolveSpeak: () => void = () => {};
  const speakPromise = new Promise<void>((resolve) => {
    resolveSpeak = resolve;
  });
  const speakSpy = vi
    .spyOn(speechService, 'speakEnglish')
    .mockImplementation(() => speakPromise);
  const enrichment = {
    wordId: 'cat',
    definition: 'first definition',
    examples: ['First cat example.', 'Second cat example.', 'Third cat example.'] as [string, string, string],
    examplesPt: ['Primeira frase com gato.', 'Segunda frase com gato.', 'Terceira frase com gato.'] as [string, string, string],
  };
  const view = render(createElement(WordEnrichment, { enrichment }));

  fireEvent.click(view.getByLabelText('Revelar definição em inglês'));
  const button = view.getByLabelText('Ouvir definição: first definition');
  fireEvent.click(button);

  assert.equal(button.getAttribute('aria-busy'), 'true', 'botão entra em loading');
  assert.ok(button.querySelector('svg.animate-spin'), 'ícone vira spinner');

  await act(async () => {
    resolveSpeak();
    await speakPromise;
  });

  assert.equal(button.getAttribute('aria-busy'), 'false', 'loading termina quando o áudio começa');
  assert.equal(button.querySelector('svg.animate-spin'), null, 'spinner some após iniciar reprodução');
  speakSpy.mockRestore();
});

test('LEX-R08: transcrição figurada aparece só quando showPronunciation está ativo', () => {
  const shown = renderWorkspace(true);
  assert.ok((shown.container.textContent ?? '').includes('a-báut'), 'transcrição visível');
  shown.unmount();

  const hidden = renderWorkspace(false);
  assert.ok(!(hidden.container.textContent ?? '').includes('a-báut'), 'transcrição oculta');
});

function memoryRecord(wordId: string): WordMemoryRecord {
  return {
    wordId,
    stage: 1,
    intervalDays: 2,
    repetitions: 1,
    lapses: 0,
    manualStatus: 'auto',
    firstStudiedDate: '2025-01-08',
    lastReviewedDate: '2025-01-09',
    nextReviewDate: '2025-01-10',
  };
}

test('IMP-R04/IMP-R06: controle de importância no estudo chama ação e confirma sem avançar', () => {
  const calls: Array<[string, number]> = [];
  const item: StudySessionItem = { entry: entry('about'), record: null, queueType: 'new_today' };
  const view = render(
    createElement(StudyWorkspace, {
      sessionQueue: [item],
      metrics: metrics(),
      preferences: { ...DEFAULT_PREFERENCES, autoSpeak: false },
      strategy,
      todayIso: TODAY,
      onSubmitReview: noop,
      onMarkAsKnown: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onReshuffleSession: noop,
      onUpdatePreferences: noop,
      onRequestExtraWords: noop,
      onOpenDictionary: noop,
      onOpenSettings: noop,
      importanceByWordId: { about: 3 },
      onSetWordImportance: (wordId: string, importance: number) => calls.push([wordId, importance]),
      practicableCount: 0,
      practice: null,
      onStartPractice: noop,
      onAdvancePractice: noop,
      onEndPractice: noop,
    }),
  );

  fireEvent.click(view.getByLabelText('Importância 5 de 5'));
  assert.deepEqual(calls, [['about', 5]]);
  const feedback = view.getByRole('status');
  assert.ok(feedback.textContent?.includes('Importância registrada'), 'confirmação acessível');
  assert.ok(view.getByText('👍'), 'emoji positivo visível');
});

test('IMP-R06: confirmação visual positiva desaparece após curta duração', () => {
  vi.useFakeTimers();
  try {
    const view = renderWorkspace(false);
    fireEvent.click(view.getByLabelText('Importância 4 de 5'));
    assert.ok(view.queryByText('👍'), 'emoji aparece imediatamente');

    act(() => {
      vi.advanceTimersByTime(1001);
    });

    assert.equal(view.queryByText('👍'), null, 'emoji some após a confirmação curta');
  } finally {
    vi.useRealTimers();
  }
});

test('IMP-R04: dicionário mostra e altera a mesma importância persistida', () => {
  const calls: Array<[string, number]> = [];
  const view = render(
    createElement(DictionaryView, {
      catalog: makeCatalog([entry('about')]),
      records: {},
      queuedWordIds: [],
      reviewLaterCount: 0,
      strategy,
      todayIso: TODAY,
      onQueueWord: noop,
      onRemoveQueuedWord: noop,
      onToggleLearned: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onGoToStudy: noop,
      importanceByWordId: { about: 4 },
      onSetWordImportance: (wordId: string, importance: number) => calls.push([wordId, importance]),
    }),
  );

  assert.equal(view.getByLabelText('Importância 4 de 5').getAttribute('aria-checked'), 'true');
  fireEvent.click(view.getByLabelText('Importância 2 de 5'));
  assert.deepEqual(calls, [['about', 2]]);
});

test('IMP-R04: agenda de progresso mostra controle de importância', () => {
  const records = { about: memoryRecord('about') };
  const view = render(
    createElement(RetentionView, {
      catalog: makeCatalog([entry('about')]),
      records,
      dailyLogs: {},
      metrics: metrics(),
      strategy,
      todayIso: TODAY,
      onToggleLearned: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onGoToStudy: noop,
      importanceByWordId: { about: 5 },
      onSetWordImportance: noop,
    }),
  );

  assert.equal(view.getByLabelText('Importância 5 de 5').getAttribute('aria-checked'), 'true');
});

test('LEX-R05/LEX-R11: pills de classe são combináveis e entrada multi-pos aparece no filtro Verbo', () => {
  const cost: DictionaryEntry = { id: 'cost', en: 'cost', pt: 'custo, custar', pos: ['n', 'v'], level: 'basic' };
  const view = render(
    createElement(DictionaryView, {
      catalog: makeCatalog([cost, entry('cat')]),
      records: {},
      queuedWordIds: [],
      reviewLaterCount: 0,
      strategy,
      todayIso: TODAY,
      onQueueWord: noop,
      onRemoveQueuedWord: noop,
      onToggleLearned: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onGoToStudy: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
    }),
  );
  assert.ok((view.container.textContent ?? '').includes('Substantivo, Verbo'), 'classes exibidas');

  const posGroup = within(view.getByRole('group', { name: 'Filtrar por classe gramatical' }));
  fireEvent.click(posGroup.getByRole('button', { name: 'Verbo' }));
  let text = view.container.textContent ?? '';
  assert.ok(text.includes('cost'), 'cost permanece no filtro Verbo');
  assert.ok(!text.includes('cat'), 'cat (só substantivo) some do filtro Verbo');

  fireEvent.click(posGroup.getByRole('button', { name: 'Substantivo' }));
  text = view.container.textContent ?? '';
  assert.ok(text.includes('cost'), 'cost permanece com Verbo + Substantivo selecionados');
  assert.ok(text.includes('cat'), 'cat volta ao somar Substantivo ao filtro');
  assert.equal(posGroup.getByRole('button', { name: 'Verbo' }).getAttribute('aria-pressed'), 'true');
  assert.equal(posGroup.getByRole('button', { name: 'Substantivo' }).getAttribute('aria-pressed'), 'true');
});

test('LEX-R05: pills de status são combináveis e status da tabela usa ícone acessível', () => {
  const laterRecord: WordMemoryRecord = {
    ...memoryRecord('laterword'),
    manualStatus: 'review_later',
  };
  const knownRecord: WordMemoryRecord = {
    ...memoryRecord('knownword'),
    manualStatus: 'learned',
  };
  const view = render(
    createElement(DictionaryView, {
      catalog: makeCatalog([entry('newword'), entry('laterword'), entry('knownword')]),
      records: { laterword: laterRecord, knownword: knownRecord },
      queuedWordIds: [],
      reviewLaterCount: 0,
      strategy,
      todayIso: TODAY,
      onQueueWord: noop,
      onRemoveQueuedWord: noop,
      onToggleLearned: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onGoToStudy: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
    }),
  );

  assert.ok(view.getByLabelText('Não estudada'), 'status novo vira ícone acessível');
  assert.ok(view.getByLabelText('Revisar depois'), 'revisar depois vira ícone acessível');
  assert.ok(view.getByLabelText('Aprendida'), 'aprendida vira ícone acessível');

  const statusGroup = within(view.getByRole('group', { name: 'Filtrar por status de estudo' }));
  fireEvent.click(statusGroup.getByRole('button', { name: 'Ciclo semanal' }));
  assert.ok(!(view.container.textContent ?? '').includes('laterword'), 'revisar depois não entra no ciclo semanal');
  fireEvent.click(statusGroup.getByRole('button', { name: 'Ciclo semanal' }));

  fireEvent.click(statusGroup.getByRole('button', { name: 'Não estudadas' }));
  let text = view.container.textContent ?? '';
  assert.ok(text.includes('newword'), 'nova permanece no filtro Não estudadas');
  assert.ok(!text.includes('laterword'), 'revisar depois some antes de ser somada');
  assert.ok(!text.includes('knownword'), 'aprendida some antes de ser somada');

  fireEvent.click(statusGroup.getByRole('button', { name: 'Revisar depois' }));
  text = view.container.textContent ?? '';
  assert.ok(text.includes('newword'), 'nova permanece ao somar status');
  assert.ok(text.includes('laterword'), 'revisar depois entra ao somar status');
  assert.ok(!text.includes('knownword'), 'aprendida ainda fica fora');
  assert.equal(statusGroup.getByRole('button', { name: 'Não estudadas' }).getAttribute('aria-pressed'), 'true');
  assert.equal(statusGroup.getByRole('button', { name: 'Revisar depois' }).getAttribute('aria-pressed'), 'true');

  fireEvent.click(statusGroup.getByRole('button', { name: 'Aprendidas / fixadas' }));
  text = view.container.textContent ?? '';
  assert.ok(text.includes('knownword'), 'aprendida entra ao somar terceiro status');
});

test('ENR-R03: dicionário expande a linha com definição e 3 frases sob demanda', () => {
  const enriched: DictionaryEntry = {
    id: 'cat',
    en: 'cat',
    pt: 'gato',
    pos: ['n'],
    level: 'basic',
    enrichment: {
      wordId: 'cat',
      definition: 'a small furry animal kept as a pet',
      examples: ['The cat sleeps.', 'My cat likes fish.', 'A cat ran past me.'],
      examplesPt: ['O gato dorme.', 'Meu gato gosta de peixe.', 'Um gato passou correndo.'],
    },
  };
  const view = render(
    createElement(DictionaryView, {
      catalog: makeCatalog([enriched, entry('zz-no-enrichment')]),
      records: {},
      queuedWordIds: [],
      reviewLaterCount: 0,
      strategy,
      todayIso: TODAY,
      onQueueWord: noop,
      onRemoveQueuedWord: noop,
      onToggleLearned: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onGoToStudy: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
    }),
  );
  assert.ok(!(view.container.textContent ?? '').includes('a small furry animal'), 'fechado por padrão');

  fireEvent.click(view.getByLabelText('Definição e frases de exemplo de cat'));
  const text = view.container.textContent ?? '';
  // ENR-R05: definição mascarada mesmo após expandir a linha
  const reveal = view.getByLabelText('Revelar definição em inglês');
  assert.ok(!text.includes('a small furry animal kept as a pet'), 'definição real não aparece antes do toque');
  assert.ok(reveal.textContent?.includes('•••'), 'definição mascarada com bullets');
  assert.ok(text.includes('The cat sleeps.'), 'frase visível');
  fireEvent.click(reveal);
  const revealedText = view.container.textContent ?? '';
  assert.ok(revealedText.includes('a small furry animal kept as a pet'), 'definição visível após toque');
  assert.ok(
    revealedText.indexOf('a small furry animal') < revealedText.indexOf('The cat sleeps.'),
    'definição antes das frases',
  );

  // ENR-R06: tradução PT mascarada por frase + link Google Translate
  const revealPt = view.getByLabelText('Revelar tradução da frase 1');
  assert.ok(!(view.container.textContent ?? '').includes('O gato dorme.'), 'tradução real não aparece antes do toque');
  assert.ok(revealPt.textContent?.includes('•••'), 'tradução mascarada com bullets');
  const googleLink = view.getByLabelText('Traduzir frase 1 no Google Translate');
  assert.ok(
    googleLink.getAttribute('href')?.startsWith('https://translate.google.com/?sl=en&tl=pt&text='),
    'link aponta pro Google Translate com a frase',
  );
  assert.ok(googleLink.getAttribute('href')?.includes('The%20cat%20sleeps.'), 'frase preenchida na URL');
  fireEvent.click(revealPt);
  assert.ok((view.container.textContent ?? '').includes('O gato dorme.'), 'tradução PT visível após toque');

  // ENR-R03/ENR-R07: o botão existe para toda entrada; uma entrada sem
  // enriquecimento (id fora do catálogo de raw) expande sem seção de revelação
  const noDataButton = view.getByLabelText(
    'Definição e frases de exemplo de zz-no-enrichment',
  );
  fireEvent.click(noDataButton);
  assert.equal(
    view.queryAllByLabelText('Revelar definição em inglês').length,
    0,
    'expandir entrada sem enriquecimento não exibe seção de revelação',
  );
});

test('UI mobile-first: tabelas de dicionário e agenda usam layout responsivo com rótulos', () => {
  const entries = [entry('about')];
  const dictionary = render(
    createElement(DictionaryView, {
      catalog: makeCatalog(entries),
      records: {},
      queuedWordIds: [],
      reviewLaterCount: 0,
      strategy,
      todayIso: TODAY,
      onQueueWord: noop,
      onRemoveQueuedWord: noop,
      onToggleLearned: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onGoToStudy: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
    }),
  );
  assert.ok(dictionary.container.querySelector('table.responsive-table'));
  assert.ok(dictionary.container.querySelector('td[data-label="Inglês"]'));
  assert.ok(
    dictionary.container.querySelector('td[data-label="Inglês"] .whitespace-nowrap'),
    'palavra em inglês não quebra letra por letra',
  );
  assert.ok(
    dictionary.container.querySelector('td[data-label="Ações"] .flex-wrap'),
    'ações podem ocupar duas linhas',
  );
  dictionary.unmount();

  const retention = render(
    createElement(RetentionView, {
      catalog: makeCatalog(entries),
      records: { about: memoryRecord('about') },
      dailyLogs: {},
      metrics: metrics(),
      strategy,
      todayIso: TODAY,
      onToggleLearned: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onGoToStudy: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
    }),
  );
  assert.ok(retention.container.querySelector('table.responsive-table'));
  assert.ok(retention.container.querySelector('td[data-label="Palavra"]'));
});

test('TAG-R04: filtro de domínio exibe só entradas marcadas e compõe com busca e nível', () => {
  const techEntry: DictionaryEntry = {
    id: 'deploy',
    en: 'deploy',
    pt: 'implantar',
    pos: ['v'],
    level: 'basic',
    tags: ['tech'],
  };
  const legalEntry: DictionaryEntry = {
    id: 'lawsuit',
    en: 'lawsuit',
    pt: 'processo judicial',
    pos: ['n'],
    level: 'intermediate',
    tags: ['legal'],
  };
  const view = render(
    createElement(DictionaryView, {
      catalog: makeCatalog([techEntry, legalEntry, entry('cat')]),
      records: {},
      queuedWordIds: [],
      reviewLaterCount: 0,
      strategy,
      todayIso: TODAY,
      onQueueWord: noop,
      onRemoveQueuedWord: noop,
      onToggleLearned: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onGoToStudy: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
    }),
  );

  const domainSelect = view.getByLabelText('Filtrar por domínio');
  assert.ok(domainSelect.textContent?.includes('Todos os domínios'));
  assert.ok(domainSelect.textContent?.includes('Tecnologia e TI'));

  // chip do domínio aparece nos metadados da linha
  const levelCell = view.container.querySelector('td[data-label="Nível"]');
  assert.ok(
    levelCell?.textContent?.includes('Tecnologia e TI'),
    'rótulo do domínio visível nos metadados da linha',
  );

  fireEvent.change(domainSelect, { target: { value: 'tech' } });
  let text = view.container.textContent ?? '';
  assert.ok(text.includes('deploy'), 'entrada do domínio permanece');
  assert.ok(!text.includes('lawsuit'), 'entrada de outro domínio some');
  assert.ok(!text.includes('pt-cat'), 'entrada sem tag some');

  // compõe com a busca textual: termo fora do domínio esvazia a listagem
  fireEvent.change(view.getByLabelText('Buscar no dicionário'), {
    target: { value: 'lawsuit' },
  });
  text = view.container.textContent ?? '';
  assert.ok(
    text.includes('Nenhuma palavra encontrada'),
    'busca fora do domínio não retorna resultados',
  );

  // compõe com o filtro de nível: o domínio só lista o nível ativo
  fireEvent.change(view.getByLabelText('Buscar no dicionário'), {
    target: { value: '' },
  });
  const levelGroup = within(
    view.getByRole('group', { name: 'Filtrar por nível de dificuldade' }),
  );
  fireEvent.click(levelGroup.getByRole('button', { name: /Intermediário/ }));
  text = view.container.textContent ?? '';
  assert.ok(
    !text.includes('deploy'),
    'nível intermediário exclui entrada básica do domínio',
  );
  fireEvent.click(levelGroup.getByRole('button', { name: /Todos/ }));
  text = view.container.textContent ?? '';
  assert.ok(text.includes('deploy'), 'entrada do domínio volta ao nível Todos');
});

test('TAG-R06: ajustes persistem o foco de domínio com padrão todos', () => {
  const calls: Array<Partial<StudyPreferences>> = [];
  const view = render(
    createElement(SettingsView, {
      preferences: { ...DEFAULT_PREFERENCES },
      engineInfo: {
        engine: 'sqlite-wasm',
        byteLength: 0,
        wordMemoryRows: 0,
        dailyLogRows: 0,
      },
      onUpdatePreferences: (patch: Partial<StudyPreferences>) =>
        calls.push(patch),
      onExportSqlite: () => new Uint8Array(0),
      onImportSqlite: async () => {},
      onExportBackup: () => '{}',
      onImportBackup: async () => {},
      onLoadDemoData: noop,
      onResetAllProgress: async () => {},
      onEnableDriveSync: async () => {},
      onDisableDriveSync: noop,
      onSyncNow: async () => 'sent' as const,
    }),
  );

  const group = view.getByLabelText('Foco de domínio das palavras novas');
  const buttons = group.querySelectorAll('button');
  assert.equal(buttons.length, 6, 'um chip por domínio');
  for (const label of [
    'Tecnologia e TI',
    'Jurídico',
    'Negócios e finanças',
    'Saúde e medicina',
    'Acadêmico',
    'Dia a dia',
  ]) {
    const chip = Array.from(buttons).find((b) =>
      b.textContent?.includes(label),
    );
    assert.ok(chip, `chip ${label} presente`);
    assert.equal(
      chip.getAttribute('aria-pressed'),
      'false',
      `chip ${label} desmarcado por padrão (vazio = todos)`,
    );
  }

  const legal = Array.from(buttons).find((b) =>
    b.textContent?.includes('Jurídico'),
  )!;
  fireEvent.click(legal);
  assert.deepEqual(calls, [{ domainFocus: ['legal'] }]);
});

test('SYN-R06: sem login a seção de sincronização mostra orientação e fica inativa', () => {
  const view = render(
    createElement(SettingsView, {
      preferences: { ...DEFAULT_PREFERENCES },
      engineInfo: {
        engine: 'sqlite-wasm',
        byteLength: 0,
        wordMemoryRows: 0,
        dailyLogRows: 0,
      },
      onUpdatePreferences: noop,
      onExportSqlite: () => new Uint8Array(0),
      onImportSqlite: async () => {},
      onExportBackup: () => '{}',
      onImportBackup: async () => {},
      onLoadDemoData: noop,
      onResetAllProgress: async () => {},
      onEnableDriveSync: async () => {},
      onDisableDriveSync: noop,
      onSyncNow: async () => 'sent' as const,
    }),
  );

  assert.ok(
    view.getByText('Sincronização'),
    'seção de sincronização presente',
  );
  assert.ok(
    view.getByText(/Entre com Google para sincronizar entre dispositivos/),
    'orientação de login visível',
  );
  assert.ok(
    !view.queryByRole('button', { name: /^Ativar$/ }),
    'botão de ativar não aparece sem login',
  );
});

test('SYN-R05: usuário logado ativa a sincronização pelo botão da seção', async () => {
  const calls: string[] = [];
  setAuthState({ authenticated: true, email: 'u@x.com', loading: false });
  const view = render(
    createElement(SettingsView, {
      preferences: { ...DEFAULT_PREFERENCES },
      engineInfo: {
        engine: 'sqlite-wasm',
        byteLength: 0,
        wordMemoryRows: 0,
        dailyLogRows: 0,
      },
      onUpdatePreferences: noop,
      onExportSqlite: () => new Uint8Array(0),
      onImportSqlite: async () => {},
      onExportBackup: () => '{}',
      onImportBackup: async () => {},
      onLoadDemoData: noop,
      onResetAllProgress: async () => {},
      onEnableDriveSync: async () => {
        calls.push('enable');
      },
      onDisableDriveSync: () => {
        calls.push('disable');
      },
      onSyncNow: async () => 'sent' as const,
    }),
  );

  assert.ok(
    view.getByText(/Inativa — ative para copiar/),
    'estado inativo exibido para usuário logado',
  );
  fireEvent.click(view.getByRole('button', { name: /^Ativar$/ }));
  assert.deepEqual(calls, ['enable']);
  setAuthState({ authenticated: false });
});

test('SYN-R05/SYN-R07: card de sincronização permite marcar dispositivo principal', async () => {
  (
    globalThis as unknown as {
      google: { accounts: { oauth2: { initTokenClient: unknown } } };
    }
  ).google = {
    accounts: {
      oauth2: {
        initTokenClient: (config: {
          callback: (r: { access_token: string; expires_in: number }) => void;
        }) => ({
          requestAccessToken: () =>
            config.callback({ access_token: 'tok', expires_in: 3600 }),
        }),
      },
    },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      new Response(JSON.stringify({ files: [{ id: 'f1' }] }), { status: 200 }),
    ),
  );
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client-id');
  setAuthState({ authenticated: true, email: 'u@x.com', loading: false });
  await enableDriveSync({});

  const view = render(
    createElement(SettingsView, {
      preferences: { ...DEFAULT_PREFERENCES },
      engineInfo: {
        engine: 'sqlite-wasm',
        byteLength: 0,
        wordMemoryRows: 0,
        dailyLogRows: 0,
      },
      onUpdatePreferences: noop,
      onExportSqlite: () => new Uint8Array(0),
      onImportSqlite: async () => {},
      onExportBackup: () => '{}',
      onImportBackup: async () => {},
      onLoadDemoData: noop,
      onResetAllProgress: async () => {},
      onEnableDriveSync: async () => {},
      onDisableDriveSync: noop,
      onSyncNow: async () => 'sent' as const,
    }),
  );

  assert.ok(view.getByText('Dispositivo principal'), 'toggle de principal visível');
  assert.equal(getDriveSyncStatus().primary, false);
  fireEvent.click(view.getByRole('switch', { name: 'Definir como principal' }));
  assert.equal(getDriveSyncStatus().primary, true);

  __resetDriveSyncForTests();
  setAuthState({ authenticated: false });
  vi.unstubAllGlobals();
});

test('SYN-R08/SYN-R09: painel mostra estado local e remoto e botão dispara a sync', async () => {
  (
    globalThis as unknown as {
      google: { accounts: { oauth2: { initTokenClient: unknown } } };
    }
  ).google = {
    accounts: {
      oauth2: {
        initTokenClient: (config: {
          callback: (r: { access_token: string; expires_in: number }) => void;
        }) => ({
          requestAccessToken: () =>
            config.callback({ access_token: 'tok', expires_in: 3600 }),
        }),
      },
    },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('alt=media')) {
        return new Response(
          JSON.stringify({
            exportedAt: '2026-12-24T12:00:00.000Z',
            snapshot: { records: { w1: {}, w2: {} } },
          }),
          { status: 200 },
        );
      }
      if (url.includes('uploadType')) {
        return new Response(JSON.stringify({ id: 'f1' }), { status: 200 });
      }
      return new Response(JSON.stringify({ files: [{ id: 'f1' }] }), {
        status: 200,
      });
    }),
  );
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client-id');
  setAuthState({ authenticated: true, email: 'u@x.com', loading: false });
  await enableDriveSync({});

  const syncCalls: string[] = [];
  const view = render(
    createElement(SettingsView, {
      preferences: { ...DEFAULT_PREFERENCES },
      engineInfo: {
        engine: 'sqlite-wasm',
        byteLength: 0,
        wordMemoryRows: 0,
        dailyLogRows: 0,
      },
      onUpdatePreferences: noop,
      onExportSqlite: () => new Uint8Array(0),
      onImportSqlite: async () => {},
      onExportBackup: () => '{}',
      onImportBackup: async () => {},
      onLoadDemoData: noop,
      onResetAllProgress: async () => {},
      onEnableDriveSync: async () => {},
      onDisableDriveSync: noop,
      onSyncNow: async () => {
        syncCalls.push('sync');
        return 'merged' as const;
      },
    }),
  );

  assert.ok(view.getByText('Estado da sincronização'), 'painel de status visível');
  assert.ok(
    view.getByText('Este dispositivo:'),
    'carimbos locais exibidos',
  );
  await vi.waitFor(() =>
    assert.ok(
      view.getByText(/cópia de .*2 palavras/),
      'estado da cópia remota exibido',
    ),
  );

  fireEvent.click(view.getByRole('button', { name: /Sincronizar agora/ }));
  await vi.waitFor(() => assert.deepEqual(syncCalls, ['sync']));
  await vi.waitFor(() =>
    assert.ok(
      view.getByText(/mesclado — nada foi perdido/),
      'resultado da sync exibido na seção',
    ),
  );

  __resetDriveSyncForTests();
  setAuthState({ authenticated: false });
  vi.unstubAllGlobals();
});

test('PRC-R04: botão Treinar de novo visível no card só quando há palavra treinável', () => {
  const item: StudySessionItem = { entry: entry('about'), record: null, queueType: 'new_today' };
  const baseProps = {
    sessionQueue: [item],
    metrics: metrics(),
    preferences: { ...DEFAULT_PREFERENCES, autoSpeak: false },
    strategy,
    todayIso: TODAY,
    onSubmitReview: noop,
    onMarkAsKnown: noop,
    onToggleReviewLater: noop,
    onStudyReviewLater: noop,
    onReshuffleSession: noop,
    onUpdatePreferences: noop,
    onRequestExtraWords: noop,
    onOpenDictionary: noop,
    onOpenSettings: noop,
    importanceByWordId: {},
    onSetWordImportance: noop,
    practice: null,
    onStartPractice: noop,
    onAdvancePractice: noop,
    onEndPractice: noop,
  };

  const without = render(
    createElement(StudyWorkspace, { ...baseProps, practicableCount: 0 }),
  );
  assert.equal(
    within(without.container).queryByRole('button', { name: /Treinar de novo/ }),
    null,
    'sem treináveis o botão não aparece',
  );
  cleanup();

  const calls: string[] = [];
  const with_ = render(
    createElement(StudyWorkspace, {
      ...baseProps,
      practicableCount: 3,
      onStartPractice: () => calls.push('start'),
    }),
  );
  const btn = within(with_.container).getByRole('button', {
    name: /Treinar de novo/,
  });
  fireEvent.click(btn);
  assert.deepEqual(calls, ['start']);
  cleanup();
});

test('PRC-R03/R04: modo treino mostra só revelar+avançar, sem controles de progresso; fim volta ao estudo', () => {
  const practiceItem = { entry: entry('about'), record: null };
  const calls: string[] = [];
  const practice = { items: [practiceItem], index: 0, round: 1 };
  const view = render(
    createElement(StudyWorkspace, {
      sessionQueue: [],
      metrics: metrics(),
      preferences: { ...DEFAULT_PREFERENCES, autoSpeak: false },
      strategy,
      todayIso: TODAY,
      onSubmitReview: noop,
      onMarkAsKnown: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onReshuffleSession: noop,
      onUpdatePreferences: noop,
      onRequestExtraWords: noop,
      onOpenDictionary: noop,
      onOpenSettings: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
      practicableCount: 1,
      practice,
      onStartPractice: () => calls.push('start'),
      onAdvancePractice: () => calls.push('next'),
      onEndPractice: () => calls.push('end'),
    }),
  );

  assert.ok(view.getByText(/Treino livre · não conta no progresso/));
  assert.ok(view.getByText('about'), 'palavra do treino exibida');
  assert.equal(
    view.queryByRole('button', { name: /Já aprendi/ }),
    null,
    'já aprendi oculto no treino',
  );
  assert.equal(
    view.queryByRole('button', { name: /Revisar depois/ }),
    null,
    'revisar depois oculto no treino',
  );
  assert.equal(
    view.queryByRole('button', { name: /Esqueci|Fácil|Difícil|Boa/i }),
    null,
    'botões de qualidade ocultos no treino',
  );

  fireEvent.click(view.getByRole('button', { name: /Revelar resposta/ }));
  assert.ok(view.getByText('pt-about'), 'tradução revelada');
  fireEvent.click(view.getByRole('button', { name: /Próxima palavra/ }));
  assert.deepEqual(calls, ['next']);

  fireEvent.click(view.getByRole('button', { name: /Sair do treino/ }));
  assert.deepEqual(calls, ['next', 'end']);
  cleanup();
});

test('PRC-R04: fim do treino oferece repetir ou voltar ao estudo', () => {
  const calls: string[] = [];
  const practice = {
    items: [{ entry: entry('about'), record: null }],
    index: 1,
    round: 1,
  };
  const view = render(
    createElement(StudyWorkspace, {
      sessionQueue: [],
      metrics: metrics(),
      preferences: { ...DEFAULT_PREFERENCES, autoSpeak: false },
      strategy,
      todayIso: TODAY,
      onSubmitReview: noop,
      onMarkAsKnown: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onReshuffleSession: noop,
      onUpdatePreferences: noop,
      onRequestExtraWords: noop,
      onOpenDictionary: noop,
      onOpenSettings: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
      practicableCount: 1,
      practice,
      onStartPractice: () => calls.push('start'),
      onAdvancePractice: () => calls.push('next'),
      onEndPractice: () => calls.push('end'),
    }),
  );

  assert.ok(view.getByText('Treino concluído'));
  fireEvent.click(view.getByRole('button', { name: /^Treinar de novo$/ }));
  fireEvent.click(view.getByRole('button', { name: /Voltar ao estudo/ }));
  assert.deepEqual(calls, ['start', 'end']);
  cleanup();
});

test('ENR-R10: sinônimos começam mascarados na seção de enriquecimento e revelam por toque', () => {
  const enrichment = {
    wordId: 'happy',
    definition: 'feeling joy',
    examples: ['She is happy.', 'A happy child.', 'Happy ending.'] as [string, string, string],
  };
  const view = render(
    createElement(WordEnrichment, {
      enrichment,
      synonyms: [{ en: 'glad', pt: 'feliz' }, { en: 'pleased', pt: 'satisfeito' }],
    }),
  );
  const text = view.container.textContent ?? '';
  assert.ok(text.includes('Sinônimos'), 'rótulo Sinônimos presente');
  assert.ok(!text.includes('glad'), 'sinônimos reais não aparecem antes do toque');
  const reveal = view.getByLabelText('Revelar sinônimos');
  assert.ok(reveal.textContent?.includes('•••'), 'linha mascarada com bullets');
  fireEvent.click(reveal);
  const revealed = view.container.textContent ?? '';
  assert.ok(revealed.includes('glad'), 'sinônimo EN visível');
  assert.ok(revealed.includes('pleased'), 'segundo sinônimo EN visível');
  assert.ok(revealed.includes('•••'), 'PT de sinônimo segue mascarada');
  assert.ok(!revealed.includes('feliz'), 'tradução PT ainda mascarada');
  assert.equal(view.queryByLabelText('Revelar sinônimos'), null, 'botão some após revelar');
  // ENR-R10: sinônimos antes da definição
  const synLabel = Array.from(view.container.querySelectorAll('span')).find(
    (el) => el.textContent === 'Sinônimos',
  );
  const defLabel = view.getByLabelText('Revelar definição em inglês');
  assert.ok(
    synLabel && synLabel.compareDocumentPosition(defLabel) & Node.DOCUMENT_POSITION_FOLLOWING,
    'linha de sinônimos vem antes da definição',
  );
  // ENR-R10: PT de cada sinônimo revela por toque individual
  fireEvent.click(view.getByLabelText('Revelar tradução de glad'));
  const afterPt = view.container.textContent ?? '';
  assert.ok(afterPt.includes('(feliz)'), 'PT revelada entre parênteses');
  assert.ok(!afterPt.includes('satisfeito'), 'PT do outro sinônimo segue mascarada');
});

test('ENR-R10/ENR-R11: sem sinônimos nenhum controle aparece; sozinhos renderizam seção própria', () => {
  const enrichment = {
    wordId: 'cat',
    definition: 'a furry animal',
    examples: ['The cat sleeps.', 'My cat.', 'A cat ran.'] as [string, string, string],
  };
  const view = render(createElement(WordEnrichment, { enrichment }));
  assert.equal(view.queryByLabelText('Revelar sinônimos'), null, 'sem sinônimos, sem controle');
  assert.ok(!(view.container.textContent ?? '').includes('Sinônimos'));
  view.unmount();

  const solo = render(
    createElement(WordSynonyms, { synonyms: [{ en: 'big', pt: 'grande' }, { en: 'large' }] }),
  );
  const reveal = solo.getByLabelText('Revelar sinônimos');
  assert.ok(reveal, 'linha de sinônimos renderiza sozinha');
  fireEvent.click(reveal);
  const soloText = solo.container.textContent ?? '';
  assert.ok(soloText.includes('big'), 'primeiro sinônimo visível');
  assert.ok(soloText.includes('large'), 'segundo sinônimo visível');
  assert.ok(solo.getByLabelText('Revelar tradução de big'), 'PT mascarada por sinônimo');
  assert.equal(solo.queryByLabelText('Revelar tradução de large'), null, 'sem PT, sem botão');
});

test('ENR-R10: card de estudo mostra sinônimos mascarados junto ao enriquecimento', () => {
  const enriched: DictionaryEntry = {
    id: 'happy',
    en: 'happy',
    pt: 'feliz',
    pos: ['adj'],
    level: 'basic',
    synonyms: [{ en: 'glad', pt: 'feliz' }, { en: 'joyful', pt: 'alegre' }],
    enrichment: {
      wordId: 'happy',
      definition: 'feeling joy',
      examples: ['She is happy.', 'A happy child.', 'Happy ending.'],
    },
  };
  const item: StudySessionItem = { entry: enriched, record: null, queueType: 'new_today' };
  const view = render(
    createElement(StudyWorkspace, {
      sessionQueue: [item],
      metrics: metrics(),
      preferences: { ...DEFAULT_PREFERENCES, autoSpeak: false },
      strategy,
      todayIso: TODAY,
      onSubmitReview: noop,
      onMarkAsKnown: noop,
      onToggleReviewLater: noop,
      onStudyReviewLater: noop,
      onReshuffleSession: noop,
      onUpdatePreferences: noop,
      onRequestExtraWords: noop,
      onOpenDictionary: noop,
      onOpenSettings: noop,
      importanceByWordId: {},
      onSetWordImportance: noop,
      practicableCount: 0,
      practice: null,
      onStartPractice: noop,
      onAdvancePractice: noop,
      onEndPractice: noop,
    }),
  );
  assert.ok(view.getByLabelText('Revelar sinônimos'), 'linha de sinônimos mascarada no card');
  assert.ok(!(view.container.textContent ?? '').includes('glad'), 'sinônimos ocultos antes do toque');
});

test('STD-R05: palavra só marcada "Revisar depois" (repetitions 0) segue card novo com "Não sabia"', () => {
  const ghostRecord: WordMemoryRecord = {
    wordId: 'about',
    stage: 1,
    intervalDays: 1,
    repetitions: 0,
    lapses: 0,
    manualStatus: 'review_later',
    firstStudiedDate: TODAY,
    lastReviewedDate: TODAY,
    nextReviewDate: TODAY,
  };
  const baseProps = {
    metrics: metrics(),
    preferences: { ...DEFAULT_PREFERENCES, autoSpeak: false },
    strategy,
    todayIso: TODAY,
    onSubmitReview: noop,
    onMarkAsKnown: noop,
    onToggleReviewLater: noop,
    onStudyReviewLater: noop,
    onReshuffleSession: noop,
    onUpdatePreferences: noop,
    onRequestExtraWords: noop,
    onOpenDictionary: noop,
    onOpenSettings: noop,
    importanceByWordId: {},
    onSetWordImportance: noop,
    practicableCount: 0,
    practice: null,
    onStartPractice: noop,
    onAdvancePractice: noop,
    onEndPractice: noop,
  };

  for (const queueType of ['queued', 'weekly_review'] as const) {
    const item: StudySessionItem = {
      entry: entry('about'),
      record: ghostRecord,
      queueType,
    };
    const view = render(
      createElement(StudyWorkspace, { ...baseProps, sessionQueue: [item] }),
    );
    fireEvent.click(view.getByRole('button', { name: /Revelar tradução/ }));
    assert.ok(
      view.queryByText('1. Não sabia'),
      `"${queueType}" com repetitions 0 mostra "Não sabia"`,
    );
    assert.equal(
      view.queryByText(/Esqueci/),
      null,
      `"${queueType}" com repetitions 0 não mostra "Esqueci"`,
    );
    assert.ok(
      view.queryByText('Primeira exposição ao termo'),
      `"${queueType}" com repetitions 0 conta como primeira exposição`,
    );
    cleanup();
  }
});
