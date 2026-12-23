import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  absoluteUrl,
  buildPublicRouteInventory,
  canonicalPath,
  DESCRIPTION_MAX_LENGTH,
  dictionaryIndexLetters,
  DICTIONARY_LEVEL_SLUGS,
  indexLetterFor,
  INTERNAL_PATHS,
  NON_ALPHA_LETTER,
  resolveSiteUrl,
  seoHeadFor,
  TITLE_MAX_LENGTH,
} from './seoRoutes';

const SAMPLE_WORDS = [
  'apple',
  'anchor',
  'Banana',
  'ébano',
  'Über',
  'cat',
  '3rd',
  'day',
];

const ROUTES = buildPublicRouteInventory({
  themeIds: ['cores', 'familia'],
  themeTitleById: { cores: 'Cores', familia: 'Família' },
  indexLetters: dictionaryIndexLetters(SAMPLE_WORDS),
  stats: { total: 8312 },
});

test('SEO-R11: SITE_URL configurável; sem env usa o fallback absoluto documentado', () => {
  assert.equal(resolveSiteUrl({}), 'https://vy-lexico.pages.dev');
  assert.equal(
    resolveSiteUrl({ SITE_URL: 'https://vy-lexico.yotserlab.com/' }),
    'https://vy-lexico.yotserlab.com',
  );
  assert.equal(
    absoluteUrl('https://vy-lexico.yotserlab.com', '/temas'),
    'https://vy-lexico.yotserlab.com/temas',
  );
});

test('SEO-R04: letra do índice ignora acentos e agrupa não-alfabéticas em 0-9', () => {
  assert.equal(indexLetterFor('apple'), 'a');
  assert.equal(indexLetterFor('ébano'), 'e');
  assert.equal(indexLetterFor('Über'), 'u');
  assert.equal(indexLetterFor('3rd'), NON_ALPHA_LETTER);
  const letters = dictionaryIndexLetters(SAMPLE_WORDS);
  assert.deepEqual(letters, ['a', 'b', 'c', 'd', 'e', 'u', NON_ALPHA_LETTER]);
});

test('SEO-R01: inventário cobre home, dicionário, níveis, letras, temas e guia', () => {
  const paths = ROUTES.map((route) => route.path);
  for (const expected of [
    '/',
    '/dicionario',
    '/dicionario/basico',
    '/dicionario/intermediario',
    '/dicionario/avancado',
    '/dicionario/indice/a',
    '/dicionario/indice/0-9',
    '/temas',
    '/temas/cores',
    '/temas/familia',
    '/verbos-passado',
  ]) {
    assert.ok(paths.includes(expected), `faltou ${expected}`);
  }
  assert.equal(
    ROUTES.some((route) =>
      (INTERNAL_PATHS as readonly string[]).includes(route.path),
    ),
    false,
    'áreas internas não entram no inventário público',
  );
});

test('SEO-R05: títulos únicos até 60 chars, descriptions únicas até 160 e canonical absoluto', () => {
  const titles = ROUTES.map((route) => seoHeadFor(route).title);
  const descriptions = ROUTES.map((route) => seoHeadFor(route).description);
  assert.equal(new Set(titles).size, titles.length, 'títulos duplicados');
  assert.equal(
    new Set(descriptions).size,
    descriptions.length,
    'descriptions duplicadas',
  );
  for (const route of ROUTES) {
    const head = seoHeadFor(route);
    assert.ok(head.title.length <= TITLE_MAX_LENGTH, head.title);
    assert.ok(head.description.length <= DESCRIPTION_MAX_LENGTH);
    assert.match(head.canonical, /^https:\/\/vy-lexico\.pages\.dev/);
    assert.ok(!head.canonical.includes('?'), 'canonical sem query');
  }
});

test('SEO-R05: canonical da home conserva /, demais sem barra final', () => {
  assert.equal(canonicalPath('/'), '/');
  assert.equal(canonicalPath('/temas/'), '/temas');
  assert.equal(canonicalPath('/temas?x=1'), '/temas');
  const head = seoHeadFor(ROUTES[0]);
  assert.equal(head.canonical, 'https://vy-lexico.pages.dev/');
});

test('SEO-R06: toda rota emite OG e Twitter completos com imagem padrão 1200x630 absoluta', () => {
  for (const route of ROUTES) {
    const head = seoHeadFor(route);
    for (const key of [
      'og:title',
      'og:description',
      'og:type',
      'og:url',
      'og:image',
      'og:image:width',
      'og:image:height',
      'og:locale',
      'og:site_name',
    ]) {
      assert.ok(head.og[key], `${route.path} sem ${key}`);
    }
    assert.equal(head.og['og:image:width'], '1200');
    assert.equal(head.og['og:image:height'], '630');
    assert.match(head.og['og:image'], /^https:\/\//);
    assert.equal(head.twitter['twitter:card'], 'summary_large_image');
    assert.match(head.twitter['twitter:image'], /^https:\/\//);
  }
});

test('SEO-R03: slugs de nível mapeiam para os 3 níveis do catálogo', () => {
  assert.deepEqual(
    DICTIONARY_LEVEL_SLUGS.map((entry) => entry.slug),
    ['basico', 'intermediario', 'avancado'],
  );
});
