import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  buildPronunciationPilotRows,
  parseCmuDict,
  selectCmuVariant,
  selectPilotRows,
} from './pronunciationPilot';

test('parseCmuDict groups numbered variants by base word', () => {
  const cmu = parseCmuDict('BEADY B IY1 D IY0\nREAD R EH1 D\nREAD(2) R IY1 D\n');
  assert.deepEqual(cmu.get('beady'), ['B IY1 D IY0']);
  assert.deepEqual(cmu.get('read'), ['R EH1 D', 'R IY1 D']);
});



test('parseCmuDict strips trailing metadata comments', () => {
  const cmu = parseCmuDict('AALBORG AO1 L B AO0 R G # place, danish\n');
  assert.deepEqual(cmu.get('aalborg'), ['AO1 L B AO0 R G']);
});

test('buildPronunciationPilotRows converts cmu pronunciation and keeps current output', () => {
  const rows = buildPronunciationPilotRows(
    [{ en: 'beady', pos: ['adj'], level: 'advanced' }],
    parseCmuDict('BEADY B IY1 D IY0\n'),
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].word, 'beady');
  assert.equal(rows[0].cmu, 'B IY1 D IY0');
  assert.equal(rows[0].converted, 'bí-di');
  assert.equal(rows[0].current, 'bídái');
  assert.equal(rows[0].coverage, 'cmu');
});

test('selectPilotRows prioritizes benchmark words first', () => {
  const rows = buildPronunciationPilotRows(
    [
      { en: 'beady', pos: ['adj'], level: 'advanced' },
      { en: 'read', pos: ['v'], level: 'basic' },
      { en: 'zzmissing', pos: ['n'], level: 'advanced' },
    ],
    parseCmuDict('BEADY B IY1 D IY0\nREAD R EH1 D\nREAD(2) R IY1 D\n'),
  );
  const selected = selectPilotRows(rows, 2);
  assert.equal(selected[0].word, 'beady');
  assert.equal(selected[1].word, 'read');
});

test('selectPilotRows creates a balanced 100-word pilot', () => {
  const makeRow = (
    word: string,
    coverage: 'cmu' | 'missing',
    variantCount: number,
    changed: boolean,
  ) => ({
    word,
    pos: ['n'] as const,
    level: 'advanced' as const,
    current: changed ? 'errado' : 'igual',
    cmu: coverage === 'cmu' ? 'B IY1 D IY0' : null,
    variants: coverage === 'cmu' ? Array.from({ length: variantCount }, () => 'B IY1 D IY0') : [],
    converted: coverage === 'cmu' ? 'igual' : null,
    coverage,
    conversionError: null,
    riskScore: 0,
  });
  const rows = [
    ...Array.from({ length: 60 }, (_, i) => makeRow(`missing${i}`, 'missing', 0, false)),
    ...Array.from({ length: 50 }, (_, i) => makeRow(`multi${i}`, 'cmu', 2, false)),
    ...Array.from({ length: 50 }, (_, i) => makeRow(`changed${i}`, 'cmu', 1, true)),
    ...Array.from({ length: 50 }, (_, i) => makeRow(`control${i}`, 'cmu', 1, false)),
  ];
  const selected = selectPilotRows(rows, 100);
  assert.equal(selected.filter((row) => row.coverage === 'missing').length, 30);
  assert.equal(selected.filter((row) => row.variants.length > 1).length, 25);
  assert.equal(
    selected.filter(
      (row) => row.coverage === 'cmu' && row.variants.length === 1 && row.current !== row.converted,
    ).length,
    25,
  );
  assert.equal(selected.length, 100);
  assert.equal(new Set(selected.map((row) => row.word)).size, 100);
});

test('selectPilotRows includes benchmark words when present', () => {
  const rows = buildPronunciationPilotRows(
    [
      { en: 'beady', pos: ['adj'], level: 'advanced' },
      { en: 'sleepy', pos: ['adj'], level: 'basic' },
      ...Array.from({ length: 120 }, (_, i) => ({
        en: `filler${i}`,
        pos: ['n'] as const,
        level: 'advanced' as const,
      })),
    ],
    parseCmuDict('BEADY B IY1 D IY0\nSLEEPY S L IY1 P IY0\n'),
  );
  const selected = selectPilotRows(rows, 100);
  assert.ok(selected.some((row) => row.word === 'beady'));
  assert.ok(selected.some((row) => row.word === 'sleepy'));
});


test('selectCmuVariant chooses verb pronunciation for close', () => {
  assert.equal(
    selectCmuVariant('close', 'v', ['K L OW1 S', 'K L OW1 Z']),
    'K L OW1 Z',
  );
});

test('selectCmuVariant chooses noun pronunciation for record', () => {
  assert.equal(
    selectCmuVariant('record', 'n', [
      'R AH0 K AO1 R D',
      'R EH1 K ER0 D',
      'R IH0 K AO1 R D',
    ]),
    'R EH1 K ER0 D',
  );
});

test('selectCmuVariant chooses verb pronunciation for present', () => {
  assert.equal(
    selectCmuVariant('present', 'v', [
      'P R EH1 Z AH0 N T',
      'P R IY0 Z EH1 N T',
      'P ER0 Z EH1 N T',
    ]),
    'P R IY0 Z EH1 N T',
  );
});

test('selectCmuVariant falls back to first variant without curated rule', () => {
  assert.equal(selectCmuVariant('friendly', 'adj', ['F R EH1 N D L IY0', 'F R EH1 N L IY0']), 'F R EH1 N D L IY0');
});

test('selectCmuVariant chooses noun pronunciation for addict', () => {
  assert.equal(
    selectCmuVariant('addict', 'n', ['AH0 D IH1 K T', 'AE1 D IH2 K T']),
    'AE1 D IH2 K T',
  );
});

test('selectCmuVariant chooses noun pronunciation for abuse', () => {
  assert.equal(
    selectCmuVariant('abuse', 'n', ['AH0 B Y UW1 S', 'AH0 B Y UW1 Z']),
    'AH0 B Y UW1 S',
  );
});

test('LEX-R11: buildPronunciationPilotRows usa a pos primária para heterônimos', () => {
  const cmu = parseCmuDict('RECORD R AH0 K AO1 R D\nRECORD(2) R EH1 K ER0 D\n');
  const [nounFirst] = buildPronunciationPilotRows(
    [{ en: 'record', pos: ['n', 'v'], level: 'basic' }],
    cmu,
  );
  assert.equal(nounFirst.cmu, 'R EH1 K ER0 D');

  const [verbFirst] = buildPronunciationPilotRows(
    [{ en: 'record', pos: ['v', 'n'], level: 'basic' }],
    cmu,
  );
  assert.equal(verbFirst.cmu, 'R AH0 K AO1 R D');
});
