import assert from 'node:assert/strict';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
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
import { DEFAULT_PREFERENCES } from '../repositories/studyProgressRepository';
import { DictionaryView } from './DictionaryView';
import { RetentionView } from './RetentionView';
import { StudyWorkspace } from './StudyWorkspace';

const strategy = new WeeklyMonthlyRetentionStrategy();
const TODAY = '2025-01-10';

afterEach(cleanup);

function entry(en: string): DictionaryEntry {
  return { id: en, en, pt: `pt-${en}`, pos: ['n'], level: 'basic' };
}

function makeCatalog(entries: DictionaryEntry[]): IDictionaryCatalog {
  return {
    all: entries,
    stats: {
      total: entries.length,
      byLevel: { basic: entries.length, intermediate: 0, advanced: 0 },
    },
    getById: (id) => entries.find((e) => e.id === id),
    getByLevel: () => entries,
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
      importanceByWordId: {},
      onSetWordImportance: noop,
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
      importanceByWordId: {},
      onSetWordImportance: noop,
    }),
  );
  const text = view.container.textContent ?? '';
  // ENR-R05: definição começa mascarada; frases já visíveis
  const reveal = view.getByLabelText('Revelar definição em inglês');
  assert.ok(reveal.querySelector('.blur-sm'), 'definição mascarada com blur');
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
      importanceByWordId: { about: 3 },
      onSetWordImportance: (wordId: string, importance: number) => calls.push([wordId, importance]),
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

test('LEX-R05/LEX-R11: entrada multi-pos aparece no filtro Verbo e exibe todas as classes', () => {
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

  fireEvent.change(view.getByRole('combobox', { name: /classe/i }), { target: { value: 'v' } });
  const text = view.container.textContent ?? '';
  assert.ok(text.includes('cost'), 'cost permanece no filtro Verbo');
  assert.ok(!text.includes('cat'), 'cat (só substantivo) some do filtro Verbo');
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
      catalog: makeCatalog([enriched, entry('dog')]),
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
  assert.ok(reveal.querySelector('.blur-sm'), 'definição mascarada com blur');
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
  assert.ok(revealPt.querySelector('.blur-sm'), 'tradução mascarada com blur');
  const googleLink = view.getByLabelText('Traduzir frase 1 no Google Translate');
  assert.ok(
    googleLink.getAttribute('href')?.startsWith('https://translate.google.com/?sl=en&tl=pt&text='),
    'link aponta pro Google Translate com a frase',
  );
  assert.ok(googleLink.getAttribute('href')?.includes('The%20cat%20sleeps.'), 'frase preenchida na URL');
  fireEvent.click(revealPt);
  assert.ok((view.container.textContent ?? '').includes('O gato dorme.'), 'tradução PT visível após toque');

  assert.equal(view.queryByLabelText('Definição e frases de exemplo de dog'), null, 'entrada sem enriquecimento não tem botão');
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
