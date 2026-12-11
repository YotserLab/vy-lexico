import assert from 'node:assert/strict';
import { test } from 'vitest';
import { dictionaryCatalog, normalizeText } from './dictionaryCatalog';
import { POS_LABELS } from '../domain/types';

const VALID_POS = new Set(['n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'int', 'det', 'num']);

test('LEX-R01: catálogo tem 8.311 entradas distribuídas em 3 níveis', () => {
  assert.equal(dictionaryCatalog.stats.total, 8311);
  assert.equal(dictionaryCatalog.stats.byLevel.basic, 2975);
  assert.equal(dictionaryCatalog.stats.byLevel.intermediate, 2676);
  assert.equal(dictionaryCatalog.stats.byLevel.advanced, 2660);
  assert.equal(dictionaryCatalog.all.length, 8311);
  for (const e of dictionaryCatalog.all) {
    assert.ok(e.en.length > 0 && e.pt.length > 0, `campos obrigatórios em ${e.id}`);
    assert.ok(['basic', 'intermediate', 'advanced'].includes(e.level));
  }
});

test('LEX-R02: ids são minúsculos únicos e en preserva a grafia canônica', () => {
  const seen = new Set<string>();
  for (const e of dictionaryCatalog.all) {
    assert.equal(e.id, e.id.toLowerCase(), `${e.id} deveria ser minúsculo`);
    assert.equal(e.id, e.en.toLowerCase(), `${e.en} deveria normalizar para o id`);
    assert.ok(e.en.length > 0, `en vazio em ${e.id}`);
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


test('LEX-R03: POS estendido inclui determinantes e numerais rotulados', () => {
  assert.equal(POS_LABELS.det, 'Determinante');
  assert.equal(POS_LABELS.num, 'Numeral');
  assert.ok(VALID_POS.has('det'));
  assert.ok(VALID_POS.has('num'));
});


test('LEX-UC04: vocabulário comum importado fica pesquisável com forma canônica', () => {
  const remember = dictionaryCatalog.getById('remember');
  assert.equal(remember?.level, 'basic');
  assert.equal(remember?.pt, 'lembrar, recordar');
  assert.equal(remember?.pos, 'v');

  const iceCream = dictionaryCatalog.getById('ice cream');
  assert.equal(iceCream?.level, 'basic');
  assert.equal(iceCream?.en, 'ice cream');
  assert.equal(iceCream?.pt, 'sorvete');

  const may = dictionaryCatalog.getById('may');
  assert.equal(may?.en, 'May');
  assert.equal(may?.level, 'basic');
  assert.equal(may?.pos, 'n');
});

test('LEX-R09: importação comum mapeia CEFR para os níveis do catálogo', () => {
  assert.equal(dictionaryCatalog.getById('again')?.level, 'basic');
  assert.equal(dictionaryCatalog.getById('achieve')?.level, 'basic');
  assert.equal(dictionaryCatalog.getById('admire')?.level, 'intermediate');
  assert.equal(dictionaryCatalog.getById('alter')?.level, 'advanced');
});

test('LEX-R10: exceções de importação usam tradução lexical neutra', () => {
  assert.equal(dictionaryCatalog.getById('remember')?.pt, 'lembrar, recordar');
  assert.equal(dictionaryCatalog.getById('may')?.pt, 'maio');
  assert.equal(dictionaryCatalog.getById('read')?.pt, 'ler');
  assert.equal(dictionaryCatalog.getById('miss')?.pt, 'perder, sentir falta');
});
