import assert from 'node:assert/strict';
import { test } from 'vitest';
import { loadSynonymsForLevel } from './synonymsLoader';
import { parseRawSynonyms } from '../dictionaryCatalog';

test('ENR-R11: loader carrega o mapa de sinônimos por nível', async () => {
  const basic = await loadSynonymsForLevel('basic');
  assert.ok(basic.size > 0, 'mapa básico vazio');

  const advanced = await loadSynonymsForLevel('advanced');
  assert.ok(advanced.size > 0, 'mapa avançado vazio');
});

test('ENR-R11: loader memoriza a promise por nível (import único)', async () => {
  const first = loadSynonymsForLevel('intermediate');
  const second = loadSynonymsForLevel('intermediate');
  assert.equal(first, second, 'deve retornar a mesma promise cacheada');
  await first;
});

test('ENR-R08: cada entrada tem 1 a 3 sinônimos distintos, sem espaço e diferentes da palavra', async () => {
  const { dictionaryCatalog } = await import('../dictionaryCatalog');
  const byId = new Map(dictionaryCatalog.all.map((entry) => [entry.id, entry]));
  for (const level of ['basic', 'intermediate', 'advanced'] as const) {
    const synonyms = await loadSynonymsForLevel(level);
    for (const [id, syns] of synonyms) {
      const entry = byId.get(id);
      assert.ok(entry, `id de sinônimo fora do catálogo: ${id}`);
      assert.ok(syns.length >= 1 && syns.length <= 3, `${id}: ${syns.length} sinônimos`);
      for (const syn of syns) {
        assert.match(syn, /^[a-z][a-z'-]*$/, `${id}: sinônimo inválido "${syn}"`);
        assert.notEqual(syn, entry.en.toLowerCase(), `${id}: sinônimo igual à palavra`);
      }
      assert.equal(new Set(syns).size, syns.length, `${id}: sinônimos duplicados`);
    }
  }
});

test('ENR-R08: parser ignora linhas sem sinônimo e limita a 3', () => {
  const map = parseRawSynonyms(`
alone
happy|glad|pleased|content|delighted
begin||start
|orphan
word | sinônimo com espaço
`);
  assert.equal(map.has('alone'), false, 'linha só com id deve ser ignorada');
  assert.deepEqual(map.get('happy'), ['glad', 'pleased', 'content']);
  assert.deepEqual(map.get('begin'), ['start']);
  assert.equal(map.has(''), false);
  assert.deepEqual(map.get('word'), ['sinônimo com espaço']);
});

test('ENR-R09: dados gerados descartam sinônimos com espaço, iguais à palavra ou variantes morfológicas', async () => {
  const { dictionaryCatalog } = await import('../dictionaryCatalog');
  const byId = new Map(dictionaryCatalog.all.map((entry) => [entry.id, entry]));
  const sharedPrefix = (a: string, b: string) => {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return i;
  };
  // Pares revisados manualmente: compartilham raiz mas SÃO sinônimos reais
  // (variantes compostas/regionais), exceção ao filtro de prefixo >= 5
  const reviewedPairs = new Set([
    'bookstore|bookshop', 'everybody|everyone', 'everyone|everybody',
    'furniture|furnishings', 'electrical|electric', 'secondly|second',
    'centenary|centennial',
  ]);
  for (const level of ['basic', 'intermediate', 'advanced'] as const) {
    const synonyms = await loadSynonymsForLevel(level);
    for (const [id, syns] of synonyms) {
      const en = byId.get(id)!.en.toLowerCase();
      for (const syn of syns) {
        assert.ok(!syn.includes(' '), `${id}: sinônimo com espaço "${syn}"`);
        assert.ok(
          sharedPrefix(en, syn) < 5 || reviewedPairs.has(`${en}|${syn}`),
          `${id}: "${syn}" compartilha prefixo >=5 com "${en}" (variante morfológica)`,
        );
      }
    }
  }
});
