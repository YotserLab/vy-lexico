import assert from 'node:assert/strict';
import { createElement } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, test } from 'vitest';
import { DictionaryIndexView } from './DictionaryIndexView';
import type { IDictionaryCatalog } from '../data/dictionaryCatalog';
import type { DictionaryEntry } from '../domain/types';

function entry(en: string, level: DictionaryEntry['level']): DictionaryEntry {
  return { id: en.toLowerCase(), en, pt: `pt-${en}`, pos: ['n'], level };
}

const ALL: DictionaryEntry[] = [
  entry('apple', 'basic'),
  entry('anchor', 'advanced'),
  entry('banana', 'basic'),
  entry('cat', 'intermediate'),
];

const CATALOG: IDictionaryCatalog = {
  all: ALL,
  stats: {
    total: ALL.length,
    byLevel: { basic: 2, intermediate: 1, advanced: 1 },
  },
  getById: (id) => ALL.find((e) => e.id === id),
  getByLevel: (level) => ALL.filter((e) => e.level === level),
  getByDomain: (domain) => ALL.filter((e) => e.tags?.includes(domain)),
};

const noop = () => {};

afterEach(cleanup);

function renderView(letter: string | null, levelSlug: string | null) {
  const searches: string[] = [];
  const view = render(
    createElement(DictionaryIndexView, {
      letter,
      levelSlug,
      catalog: CATALOG,
      onOpenSearch: (term) => searches.push(term),
      onOpenDictionary: noop,
      onOpenLetter: noop,
      onOpenLevel: noop,
    }),
  );
  return { view, searches };
}

test('SEO-R04: página da letra lista entradas EN-PT agrupadas por nível', () => {
  const { view, searches } = renderView('a', null);
  assert.ok(view.getByText('Palavras com a letra A'));
  assert.ok(
    view.getAllByText('Básico').length >= 2,
    'chip de nível + cabeçalho do grupo',
  );
  assert.ok(view.getAllByText('Avançado').length >= 1);
  assert.ok(view.getByText('apple'));
  assert.ok(view.getByText('anchor'));
  assert.ok(view.queryByText('banana') === null, 'outra letra não aparece');

  view.getByText('apple').closest('button')!.click();
  assert.equal(searches[0], 'apple');
});

test('SEO-R03: página de nível agrupa entradas por letra com links de busca', () => {
  const { view } = renderView(null, 'basico');
  assert.ok(view.getByText('Nível básico'));
  assert.ok(view.getByText('apple'));
  assert.ok(view.getByText('banana'));
  assert.ok(view.queryByText('cat') === null, 'outro nível não aparece');
});
