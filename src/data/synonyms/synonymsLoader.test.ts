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
        assert.match(syn.en, /^[a-z][a-z'-]*$/, `${id}: sinônimo inválido "${syn.en}"`);
        assert.notEqual(syn.en, entry.en.toLowerCase(), `${id}: sinônimo igual à palavra`);
        if (syn.pt !== undefined) assert.ok(syn.pt.length > 0, `${id}: PT vazio em "${syn.en}"`);
      }
      assert.equal(new Set(syns.map((s) => s.en)).size, syns.length, `${id}: sinônimos duplicados`);
    }
  }
});

test('ENR-R08: parser ignora linhas sem sinônimo e alinha PT por posição', () => {
  const map = parseRawSynonyms(`
alone
happy|glad|pleased|content
begin|start|||começar
word|term|vocable||termo|
|orphan
`);
  assert.equal(map.has('alone'), false, 'linha só com id deve ser ignorada');
  assert.deepEqual(map.get('happy'), [{ en: 'glad' }, { en: 'pleased' }, { en: 'content' }]);
  assert.deepEqual(map.get('begin'), [{ en: 'start', pt: 'começar' }]);
  assert.deepEqual(map.get('word'), [
    { en: 'term', pt: 'termo' },
    { en: 'vocable' },
  ]);
  assert.equal(map.has(''), false);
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
        assert.ok(!syn.en.includes(' '), `${id}: sinônimo com espaço "${syn.en}"`);
        assert.ok(
          sharedPrefix(en, syn.en) < 5 || reviewedPairs.has(`${en}|${syn.en}`),
          `${id}: "${syn.en}" compartilha prefixo >=5 com "${en}" (variante morfológica)`,
        );
      }
    }
  }
});
