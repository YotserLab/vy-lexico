import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  availableIndexLetters,
  entriesForLetter,
  lettersForLevel,
} from './dictionaryIndex';
import type { DictionaryEntry } from '../domain/types';

function entry(en: string, level: DictionaryEntry['level']): DictionaryEntry {
  return { id: en.toLowerCase(), en, pt: `pt:${en}`, pos: ['n'], level };
}

const ENTRIES: DictionaryEntry[] = [
  entry('apple', 'basic'),
  entry('anchor', 'advanced'),
  entry('banana', 'basic'),
  entry('éclair', 'advanced'),
  entry('cat', 'intermediate'),
  entry('3rd', 'intermediate'),
];

test('SEO-R04: letra agrupa entradas por nível na ordem básico→avançado', () => {
  const groups = entriesForLetter(ENTRIES, 'a');
  assert.deepEqual(
    groups.map((group) => [group.levelLabel, group.entries.map((e) => e.en)]),
    [
      ['Básico', ['apple']],
      ['Avançado', ['anchor']],
    ],
  );
});

test('SEO-R04: letra sem entradas retorna grupos vazios e não gera página', () => {
  assert.equal(entriesForLetter(ENTRIES, 'z').length, 0);
  assert.ok(!availableIndexLetters(ENTRIES).includes('z'));
});

test('SEO-R04: palavra acentuada entra na letra normalizada e não-alfa em 0-9', () => {
  const eGroups = entriesForLetter(ENTRIES, 'e');
  assert.equal(eGroups[0].entries[0].en, 'éclair');
  const numGroups = entriesForLetter(ENTRIES, '0-9');
  assert.equal(numGroups[0].entries[0].en, '3rd');
});

test('SEO-R03: página de nível agrupa entradas por letra do índice', () => {
  const groups = lettersForLevel(ENTRIES.filter((e) => e.level === 'basic'));
  assert.deepEqual(
    groups.map((group) => [group.letter, group.entries.map((e) => e.en)]),
    [
      ['a', ['apple']],
      ['b', ['banana']],
    ],
  );
});
