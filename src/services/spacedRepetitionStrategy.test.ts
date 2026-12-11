import assert from 'node:assert/strict';
import { test } from 'vitest';
import { WordMemoryRecord } from '../domain/types';
import { WeeklyMonthlyRetentionStrategy } from './spacedRepetitionStrategy';

const strategy = new WeeklyMonthlyRetentionStrategy();
const TODAY = '2025-01-10';

function record(partial: Partial<WordMemoryRecord>): WordMemoryRecord {
  return {
    wordId: 'test',
    stage: 0,
    intervalDays: 1,
    repetitions: 1,
    lapses: 0,
    manualStatus: 'auto',
    firstStudiedDate: '2025-01-01',
    lastReviewedDate: '2025-01-09',
    nextReviewDate: TODAY,
    ...partial,
  };
}

test('STD-R01: forgot retorna ao stage 0 com +1 dia e incrementa lapses', () => {
  const current = record({ stage: 4, lapses: 2 });
  const out = strategy.applyReview('w', current, 'forgot', TODAY);
  assert.equal(out.stage, 0);
  assert.equal(out.intervalDays, 1);
  assert.equal(out.nextReviewDate, '2025-01-11');
  assert.equal(out.lapses, 3);
  assert.equal(out.repetitions, 2);
});

test('STD-R02: good progride pelos estágios do ciclo semanal/mensal', () => {
  const cases: Array<[number, number, number, string]> = [
    [0, 1, 1, '2025-01-11'],
    [1, 2, 2, '2025-01-12'],
    [2, 3, 4, '2025-01-14'],
    [3, 4, 30, '2025-02-09'],
    [4, 5, 30, '2025-02-09'],
    [5, 5, 60, '2025-03-11'],
  ];
  for (const [from, toStage, interval, date] of cases) {
    const out = strategy.computeNext(record({ stage: from as never }), 'good', TODAY);
    assert.equal(out.nextStage, toStage, `stage ${from}`);
    assert.equal(out.intervalDays, interval, `stage ${from}`);
    assert.equal(out.nextReviewDate, date, `stage ${from}`);
  }
  const fresh = strategy.computeNext(null, 'good', TODAY);
  assert.equal(fresh.nextStage, 1);
  assert.equal(fresh.intervalDays, 1);
});

test('STD-R03: hard atrasa a progressão com intervalos curtos', () => {
  const cases: Array<[number, number, number]> = [
    [0, 1, 1],
    [1, 1, 2],
    [2, 2, 3],
    [3, 3, 7],
    [4, 4, 15],
  ];
  for (const [from, toStage, interval] of cases) {
    const out = strategy.computeNext(record({ stage: from as never }), 'hard', TODAY);
    assert.equal(out.nextStage, toStage, `stage ${from}`);
    assert.equal(out.intervalDays, interval, `stage ${from}`);
  }
});

test('STD-R03: easy acelera a progressão', () => {
  assert.deepEqual(
    strategy.computeNext(null, 'easy', TODAY),
    { nextStage: 2, intervalDays: 3, nextReviewDate: '2025-01-13' },
  );
  const fromOne = strategy.computeNext(record({ stage: 1 }), 'easy', TODAY);
  assert.equal(fromOne.nextStage, 3);
  assert.equal(fromOne.intervalDays, 7);
  const fromThree = strategy.computeNext(record({ stage: 3 }), 'easy', TODAY);
  assert.equal(fromThree.nextStage, 4);
  assert.equal(fromThree.intervalDays, 30);
  const fromFour = strategy.computeNext(record({ stage: 4 }), 'easy', TODAY);
  assert.equal(fromFour.nextStage, 5);
  assert.equal(fromFour.intervalDays, 60);
});

test('STD-R04: markAsLearned fixa stage 5, 60 dias e manualStatus learned', () => {
  const out = strategy.markAsLearned('w', null, TODAY);
  assert.equal(out.stage, 5);
  assert.equal(out.intervalDays, 60);
  assert.equal(out.manualStatus, 'learned');
  assert.equal(out.nextReviewDate, '2025-03-11');
  assert.equal(out.repetitions, 1);
});

test('STD-R05: markForReviewLater adia em deferDays preservando stage ≤3', () => {
  const out = strategy.markForReviewLater('w', record({ stage: 2 }), TODAY, 3);
  assert.equal(out.manualStatus, 'review_later');
  assert.equal(out.stage, 2);
  assert.equal(out.nextReviewDate, '2025-01-13');
  const high = strategy.markForReviewLater('w', record({ stage: 5 }), TODAY, 1);
  assert.equal(high.stage, 1);
});

test('STD-R06: classifyPhase e isDue respeitam estágio e status learned', () => {
  assert.equal(strategy.classifyPhase(null), 'new');
  assert.equal(strategy.classifyPhase(record({ stage: 3 })), 'weekly');
  assert.equal(strategy.classifyPhase(record({ stage: 4 })), 'monthly');
  assert.equal(strategy.classifyPhase(record({ stage: 5 })), 'mastered');
  assert.equal(strategy.classifyPhase(record({ stage: 5, manualStatus: 'learned' })), 'mastered');

  assert.equal(strategy.isDue(record({ nextReviewDate: TODAY }), TODAY), true);
  assert.equal(strategy.isDue(record({ nextReviewDate: '2025-01-11' }), TODAY), false);
  assert.equal(
    strategy.isDue(record({ manualStatus: 'learned', nextReviewDate: '2020-01-01' }), TODAY),
    false,
  );
});
