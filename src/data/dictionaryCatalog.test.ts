import assert from 'node:assert/strict';
import { test } from 'vitest';
import { dictionaryCatalog, normalizeText } from './dictionaryCatalog';

const VALID_POS = new Set(['n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'int']);

test('LEX-R01: catálogo tem 7.000 entradas distribuídas em 3 níveis', () => {
  assert.equal(dictionaryCatalog.stats.total, 7000);
  assert.equal(dictionaryCatalog.stats.byLevel.basic, 2334);
  assert.equal(dictionaryCatalog.stats.byLevel.intermediate, 2333);
  assert.equal(dictionaryCatalog.stats.byLevel.advanced, 2333);
  assert.equal(dictionaryCatalog.all.length, 7000);
  for (const e of dictionaryCatalog.all) {
    assert.ok(e.en.length > 0 && e.pt.length > 0, `campos obrigatórios em ${e.id}`);
    assert.ok(['basic', 'intermediate', 'advanced'].includes(e.level));
  }
});

test('LEX-R02: ids são minúsculos, únicos e iguais ao campo en', () => {
  const seen = new Set<string>();
  for (const e of dictionaryCatalog.all) {
    assert.equal(e.id, e.en);
    assert.equal(e.en, e.en.toLowerCase(), `${e.en} deveria ser minúsculo`);
    assert.ok(!seen.has(e.id), `duplicata: ${e.id}`);
    seen.add(e.id);
  }
});

test('LEX-R03: toda pos pertence ao conjunto válido', () => {
  for (const e of dictionaryCatalog.all) {
    assert.ok(VALID_POS.has(e.pos), `pos inválida ${e.pos} em ${e.en}`);
  }
});

test('LEX-R04: entradas ordenadas alfabeticamente dentro de cada nível', () => {
  for (const level of ['basic', 'intermediate', 'advanced'] as const) {
    const list = dictionaryCatalog.getByLevel(level);
    for (let i = 1; i < list.length; i++) {
      assert.ok(
        list[i - 1].en.localeCompare(list[i].en) <= 0,
        `${level}: ${list[i - 1].en} deveria vir antes de ${list[i].en}`,
      );
    }
  }
});

test('LEX-R05: normalizeText remove acentos, baixa caixa e apara espaços', () => {
  assert.equal(normalizeText('  Cão  '), 'cao');
  assert.equal(normalizeText('ÁGUA'), 'agua');
  assert.equal(normalizeText('Atenção'), 'atencao');
});
