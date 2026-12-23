import assert from 'node:assert/strict';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, test } from 'vitest';
import { createElement } from 'react';
import { DictionaryEntry, WordEnrichment } from '../domain/types';
import { useWordEnrichment } from './useWordEnrichment';

afterEach(cleanup);

const flush = () =>
  act(async () => {
    const { loadEnrichmentForLevel } = await import(
      '../data/enrichment/enrichmentLoader'
    );
    await Promise.all([
      loadEnrichmentForLevel('basic'),
      loadEnrichmentForLevel('intermediate'),
      loadEnrichmentForLevel('advanced'),
    ]);
  });

function Probe({ entry }: { entry: DictionaryEntry | null }) {
  const enrichment = useWordEnrichment(entry);
  return createElement('output', null, enrichment?.definition ?? 'none');
}

test('ENR-R07: hook carrega enriquecimento do nível de forma assíncrona', async () => {
  const entry: DictionaryEntry = {
    id: 'cat',
    en: 'cat',
    pt: 'gato',
    pos: ['n'],
    level: 'basic',
  };
  const view = render(createElement(Probe, { entry }));
  assert.equal(view.container.textContent, 'none', 'começa sem dados');
  await flush();
  assert.ok(
    (view.container.textContent ?? '').includes('cat is a small furry animal'),
    'definição real carregada após o await',
  );
});

test('ENR-R07: troca de card não exibe conteúdo da palavra anterior', async () => {
  const cat: DictionaryEntry = {
    id: 'cat',
    en: 'cat',
    pt: 'gato',
    pos: ['n'],
    level: 'basic',
  };
  const dog: DictionaryEntry = {
    id: 'dog',
    en: 'dog',
    pt: 'cachorro',
    pos: ['n'],
    level: 'basic',
  };
  const view = render(createElement(Probe, { entry: cat }));
  await flush();
  const catText = view.container.textContent ?? '';
  assert.ok(catText.includes('cat'), 'definição de cat visível');

  view.rerender(createElement(Probe, { entry: dog }));
  assert.equal(
    view.container.textContent,
    'none',
    'na troca o conteúdo é limpo até a nova carga',
  );
  await flush();
  const dogText = view.container.textContent ?? '';
  assert.ok(!dogText.includes('furry animal'), 'não resta definição de cat');
});

test('ENR-R07: entrada com enriquecimento embutido é usada diretamente', () => {
  const inline: WordEnrichment = {
    wordId: 'x',
    definition: 'inline fixture definition',
    examples: ['One.', 'Two.', 'Three.'],
  };
  const entry: DictionaryEntry = {
    id: 'x',
    en: 'x',
    pt: 'x',
    pos: ['n'],
    level: 'basic',
    enrichment: inline,
  };
  const view = render(createElement(Probe, { entry }));
  assert.equal(view.container.textContent, 'inline fixture definition');
});

test('ENR-R07: entrada nula retorna indefinido', () => {
  const view = render(createElement(Probe, { entry: null }));
  assert.equal(view.container.textContent, 'none');
});
