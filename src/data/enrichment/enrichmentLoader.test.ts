import assert from 'node:assert/strict';
import { test } from 'vitest';
import { loadEnrichmentForLevel } from './enrichmentLoader';

test('ENR-R07: loader carrega o mapa de enriquecimento por nível', async () => {
  const basic = await loadEnrichmentForLevel('basic');
  assert.ok(basic.size > 0, 'mapa básico vazio');
  const cat = basic.get('cat');
  assert.ok(cat, 'cat ausente no nível básico');
  assert.equal(cat.examples.length, 3);

  const advanced = await loadEnrichmentForLevel('advanced');
  assert.ok(advanced.size > 0, 'mapa avançado vazio');
});

test('ENR-R07: loader memoriza a promise por nível (import único)', async () => {
  const first = loadEnrichmentForLevel('intermediate');
  const second = loadEnrichmentForLevel('intermediate');
  assert.equal(first, second, 'deve retornar a mesma promise cacheada');
  await first;
});

test('ENR-R01: ids de enriquecimento inexistentes no catálogo são ignorados', async () => {
  const { dictionaryCatalog } = await import('../dictionaryCatalog');
  const catalogIds = new Set(dictionaryCatalog.all.map((entry) => entry.id));
  for (const level of ['basic', 'intermediate', 'advanced'] as const) {
    const byId = await loadEnrichmentForLevel(level);
    for (const id of byId.keys()) {
      assert.ok(catalogIds.has(id), `id de enriquecimento fora do catálogo: ${id}`);
    }
  }
});
