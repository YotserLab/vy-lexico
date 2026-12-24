import { DOMAIN_TAGS, DOMAIN_TAGS_RAW, DOMAIN_TAG_LABELS, parseDomainTags } from './tags/domainTags';
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { dictionaryCatalog, normalizeText, parseRawEnrichment, parseRawLexicon } from './dictionaryCatalog';
import { loadEnrichmentForLevel } from './enrichment/enrichmentLoader';
import { BASIC_ENRICHMENT_RAW } from './enrichment/basicEnrichment';
import { INTERMEDIATE_ENRICHMENT_RAW } from './enrichment/intermediateEnrichment';
import { ADVANCED_ENRICHMENT_RAW } from './enrichment/advancedEnrichment';
import { POS_LABELS } from '../domain/types';

const VALID_POS = new Set(['n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'int', 'det', 'num']);

test('LEX-R01: catálogo tem 8.312 entradas distribuídas em 3 níveis', () => {
  assert.equal(dictionaryCatalog.stats.total, 8312);
  assert.equal(dictionaryCatalog.stats.byLevel.basic, 2976);
  assert.equal(dictionaryCatalog.stats.byLevel.intermediate, 2676);
  assert.equal(dictionaryCatalog.stats.byLevel.advanced, 2660);
  assert.equal(dictionaryCatalog.all.length, 8312);
  for (const e of dictionaryCatalog.all) {
    assert.ok(e.en.length > 0 && e.pt.length > 0, `campos obrigatórios em ${e.id}`);
    assert.ok(['basic', 'intermediate', 'advanced'].includes(e.level));
  }
});

// LEX-R02/LEX-R13: entradas com id explícito do 4º campo raw divergem de en.toLowerCase()
const EXPLICIT_IDS = new Set(['may-modal']);

test('LEX-R02: ids são minúsculos únicos e en preserva a grafia canônica', () => {
  const seen = new Set<string>();
  for (const e of dictionaryCatalog.all) {
    assert.equal(e.id, e.id.toLowerCase(), `${e.id} deveria ser minúsculo`);
    if (!EXPLICIT_IDS.has(e.id)) {
      assert.equal(e.id, e.en.toLowerCase(), `${e.en} deveria normalizar para o id`);
    }
    assert.ok(e.en.length > 0, `en vazio em ${e.id}`);
    assert.ok(!seen.has(e.id), `duplicata: ${e.id}`);
    seen.add(e.id);
  }
});

test('LEX-R03: toda pos é lista não vazia do conjunto válido, primária primeiro', () => {
  for (const e of dictionaryCatalog.all) {
    assert.ok(e.pos.length > 0, `pos vazia em ${e.en}`);
    for (const p of e.pos) {
      assert.ok(VALID_POS.has(p), `pos inválida ${p} em ${e.en}`);
    }
  }
});

test('LEX-R03: parser aceita lista ordenada de classes, deduplica e descarta inválidas', () => {
  const [cost] = parseRawLexicon('cost|custo, custar|n,v', 'basic', new Set());
  assert.deepEqual(cost.pos, ['n', 'v']);

  const [dup] = parseRawLexicon('x|y|v,v,n', 'basic', new Set());
  assert.deepEqual(dup.pos, ['v', 'n']);

  const [invalid] = parseRawLexicon('x|y|foo', 'basic', new Set());
  assert.deepEqual(invalid.pos, ['n']);

  const [mixed] = parseRawLexicon('x|y|adj,foo,v', 'basic', new Set());
  assert.deepEqual(mixed.pos, ['adj', 'v']);
});

test('LEX-R02/LEX-R13: 4º campo raw define id explícito normalizado em minúsculas', () => {
  const entries = parseRawLexicon(
    'May|maio|n\nmay|poder, talvez|v|May-Modal',
    'basic',
    new Set(),
  );
  assert.equal(entries.length, 2);
  assert.equal(entries[0].id, 'may');
  assert.equal(entries[1].id, 'may-modal');
  assert.equal(entries[1].en, 'may');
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
  assert.deepEqual(remember?.pos, ['v']);

  const iceCream = dictionaryCatalog.getById('ice cream');
  assert.equal(iceCream?.level, 'basic');
  assert.equal(iceCream?.en, 'ice cream');
  assert.equal(iceCream?.pt, 'sorvete');

  const may = dictionaryCatalog.getById('may');
  assert.equal(may?.en, 'May');
  assert.equal(may?.level, 'basic');
  assert.deepEqual(may?.pos, ['n']);
});

test('LEX-R13: modal may coexiste com May via id explícito may-modal', () => {
  const modal = dictionaryCatalog.getById('may-modal');
  assert.equal(modal?.en, 'may');
  assert.equal(modal?.pt, 'poder, talvez');
  assert.deepEqual(modal?.pos, ['v']);
  assert.equal(modal?.level, 'basic');
});

test('ENR-R01: parser de enriquecimento exige 5 campos e ignora linhas inválidas', () => {
  const map = parseRawEnrichment(
    'cat|a small pet|The cat sleeps.|I like cats.|A cat ran.\n' +
      'incompleto|só definição\n' +
      '|||a|b\n' +
      'dog|a loyal pet|Dogs bark.|My dog runs.|The dog ate.',
  );
  assert.equal(map.size, 2);
  const cat = map.get('cat');
  assert.equal(cat?.definition, 'a small pet');
  assert.deepEqual(cat?.examples, ['The cat sleeps.', 'I like cats.', 'A cat ran.']);
  assert.ok(map.has('dog'));
  assert.ok(!map.has('incompleto'));
});

test('ENR-UC01/ENR-R07: entrada enriquecida expõe definição e 3 frases via loader assíncrono', async () => {
  const cat = dictionaryCatalog.getById('cat');
  assert.ok(cat, 'cat existe no catálogo');
  assert.equal(cat.enrichment, undefined, 'catálogo não embute enriquecimento');
  const byId = await loadEnrichmentForLevel(cat.level);
  const enrichment = byId.get('cat');
  assert.equal(enrichment?.definition, 'A cat is a small furry animal that people often keep as a pet in their homes.');
  assert.equal(enrichment?.examples.length, 3);
});

test('ENR-R04: enriquecimento cobre o nível com definição e 3 frases em inglês simples', () => {
  const raws = {
    basic: BASIC_ENRICHMENT_RAW,
    intermediate: INTERMEDIATE_ENRICHMENT_RAW,
    advanced: ADVANCED_ENRICHMENT_RAW,
  } as const;
  const ptAccents = /[ãõçéêáíóúàâèü]/i;
  for (const [level, raw] of Object.entries(raws)) {
    const map = parseRawEnrichment(raw);
    const levelIds = new Set(
      dictionaryCatalog.getByLevel(level as 'basic').map((e) => e.id),
    );
    assert.equal(map.size, levelIds.size, `${level}: cobertura incompleta`);
    for (const [id, enrichment] of map) {
      assert.ok(levelIds.has(id), `${level}: id fora do nível: ${id}`);
      assert.ok(enrichment.definition.length >= 4, `${id}: definição curta demais`);
      assert.equal(enrichment.examples.length, 3, `${id}: precisa de 3 frases`);
      for (const text of [enrichment.definition, ...enrichment.examples]) {
        assert.ok(!ptAccents.test(text), `acento PT em ${id}: ${text}`);
        assert.ok(!text.includes('|'), `pipe em ${id}: ${text}`);
      }
    }
  }
});

test('ENR-R01/ENR-R06: campos 6-8 do raw viram tradução PT opcional das frases', () => {
  const map = parseRawEnrichment(
    'cat|a pet animal|The cat sleeps.|My cat eats fish.|A cat ran.|O gato dorme.|Meu gato come peixe.|Um gato correu.\n' +
      'dog|a loyal animal|The dog barks.|My dog runs.|A dog sits.\n' +
      'cow|a farm animal|The cow moos.|A cow grazes.|The cow drinks.|só uma|só duas',
  );
  assert.deepEqual(map.get('cat')?.examplesPt, [
    'O gato dorme.',
    'Meu gato come peixe.',
    'Um gato correu.',
  ]);
  assert.equal(map.get('dog')?.examplesPt, undefined, 'linha com 5 campos segue sem tradução');
  assert.equal(map.get('cow')?.examplesPt, undefined, 'tradução parcial é descartada');
});

test('ENR-R01/ENR-R07: loader cobre todas as entradas de cada nível', async () => {
  for (const level of ['basic', 'intermediate', 'advanced'] as const) {
    const entries = dictionaryCatalog.getByLevel(level);
    assert.ok(entries.length > 0);
    const byId = await loadEnrichmentForLevel(level);
    for (const entry of entries) {
      assert.ok(byId.has(entry.id), `${level}/${entry.id}: sem enriquecimento no loader`);
    }
  }
});

test('LEX-R12: verbos do guia marcados com classe verbal', () => {
  assert.deepEqual(dictionaryCatalog.getById('cost')?.pos, ['n', 'v']);
  assert.deepEqual(dictionaryCatalog.getById('run')?.pos, ['v']);
  assert.deepEqual(dictionaryCatalog.getById('answer')?.pos, ['n', 'v']);
  assert.deepEqual(dictionaryCatalog.getById('live')?.pos, ['v']);
  assert.deepEqual(dictionaryCatalog.getById('clean')?.pos, ['adj', 'v']);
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

test('TAG-R02: parser de tags valida ids de domínio, deduplica e ignora linhas inválidas', () => {
  const raw = `
    server|tech,business
    verdict|legal, legal
    broker|bogus,business
    |tech
    lonely|
    lawsuit|legal
  `;
  const map = parseDomainTags(raw);
  assert.deepEqual(map.get('server'), ['tech', 'business']);
  assert.deepEqual(map.get('verdict'), ['legal']);
  assert.deepEqual(map.get('broker'), ['business']);
  assert.deepEqual(map.get('lawsuit'), ['legal']);
  assert.equal(map.size, 4);
});

test('TAG-R03: catálogo une tags por wordId e getByDomain retorna só entradas marcadas', () => {
  for (const entry of dictionaryCatalog.all) {
    if (entry.tags) {
      assert.ok(entry.tags.length > 0, `${entry.id}: tags vazia não deveria estar atribuída`);
      for (const tag of entry.tags) {
        assert.ok(DOMAIN_TAGS.some((dt) => dt.id === tag), `${entry.id}: tag inválida ${tag}`);
      }
      assert.ok(
        dictionaryCatalog.getByDomain(entry.tags[0]).includes(entry),
        `${entry.id}: deveria aparecer em getByDomain`,
      );
    }
  }
  // TAG-R02: toda wordId atribuída no arquivo existe no catálogo
  for (const wordId of parseDomainTags(DOMAIN_TAGS_RAW).keys()) {
    assert.ok(dictionaryCatalog.getById(wordId), `tag orfã: ${wordId} não existe no catálogo`);
  }
});

test('TAG-R01: registro editorial tem os 6 domínios com rótulos PT-BR', () => {
  assert.deepEqual(
    DOMAIN_TAGS.map((t) => t.id),
    ['tech', 'legal', 'business', 'medical', 'academic', 'daily'],
  );
  for (const tag of DOMAIN_TAGS) {
    assert.ok(tag.label.length > 0, `${tag.id}: rótulo PT-BR ausente`);
    assert.equal(DOMAIN_TAG_LABELS[tag.id], tag.label);
  }
});
