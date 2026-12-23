import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, test } from 'vitest';
import {
  applySeoHead,
  filePathForRoute,
  injectFallback,
  renderPage,
  runPrerender,
} from './prerender';
import type { SeoRoute } from '../../src/data/seoRoutes';
import { seoHeadFor } from '../../src/data/seoRoutes';

const TEMPLATE = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="robots" content="noindex" />
  <title>VY Lexico — Dicionário e Memória EN–PT</title>
  <meta name="description" content="Descrição padrão do shell." />
  <meta property="og:title" content="Shell OG" />
  <meta name="twitter:card" content="summary" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/assets/index.js"></script>
</body>
</html>`;

const ROUTE: SeoRoute = {
  path: '/temas',
  kind: 'themes',
  title: 'Temas de vocabulário — VY Lexico',
  description: 'Listas temáticas de vocabulário inglês-português.',
};

const tmpDirs: string[] = [];

function tmpDist(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-dist-'));
  fs.writeFileSync(path.join(dir, 'index.html'), TEMPLATE);
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length) {
    fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true });
  }
});

test('SEO-R05/SEO-R06: applySeoHead troca title, description e robots e injeta canonical+OG', () => {
  const html = applySeoHead(TEMPLATE, seoHeadFor(ROUTE, 'https://ex.com'));
  assert.ok(html.includes('<title>Temas de vocabulário — VY Lexico</title>'));
  assert.ok(html.includes('content="Listas temáticas de vocabulário'));
  assert.ok(html.includes('<meta name="robots" content="index,follow" />'));
  assert.ok(html.includes('<link rel="canonical" href="https://ex.com/temas" />'));
  assert.ok(html.includes('<meta property="og:url" content="https://ex.com/temas" />'));
  assert.ok(html.includes('<meta property="og:image:width" content="1200" />'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'));
  assert.ok(!html.includes('content="Shell OG"'), 'OG antigo removido');
});

test('SEO-R10: injectFallback coloca conteúdo legível sem JS após #root', () => {
  const html = injectFallback(TEMPLATE, '<h1>Olá</h1>');
  assert.ok(html.includes('id="seo-fallback"'));
  assert.ok(html.indexOf('id="seo-fallback"') > html.indexOf('id="root"'));
});

test('SEO-R01: renderPage produz HTML completo com conteúdo principal e assets do shell', () => {
  const html = renderPage(TEMPLATE, ROUTE, 'https://ex.com', {
    totalWords: 8312,
    indexLetters: ['a'],
  });
  assert.ok(html.includes('/assets/index.js'), 'mantém o bundle do app');
  assert.ok(html.includes('id="seo-fallback"'));
  assert.ok(html.includes('Temas de vocabulário'));
});

test('SEO-R01/SEO-R02: runPrerender gera index das rotas públicas e shell.html noindex', () => {
  const dist = tmpDist();
  const result = runPrerender(dist, { siteUrl: 'https://ex.com' });

  assert.ok(result.routes.includes('/'));
  assert.ok(result.routes.includes('/temas'));
  assert.ok(result.routes.includes('/verbos-passado'));
  assert.ok(result.routes.includes('/dicionario'));
  assert.ok(
    !result.routes.some((route) => route.startsWith('/estudar')),
    'áreas internas fora do pré-render',
  );

  const home = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  assert.ok(home.includes('<link rel="canonical" href="https://ex.com/"'));
  assert.ok(home.includes('index,follow'));

  const temas = fs.readFileSync(
    path.join(dist, 'temas', 'index.html'),
    'utf8',
  );
  assert.ok(temas.includes('id="seo-fallback"'));
  assert.ok(temas.includes('canonical" href="https://ex.com/temas"'));

  const shell = fs.readFileSync(path.join(dist, 'shell.html'), 'utf8');
  assert.ok(shell.includes('content="noindex"'), 'shell segue noindex');
});

test('SEO-R03/SEO-R04: modo dictionary-index gera páginas de nível e letra com entradas', () => {
  const dist = tmpDist();
  const result = runPrerender(dist, {
    siteUrl: 'https://ex.com',
    includeDictionaryIndex: true,
    contentContext: {
      indexLetters: ['a'],
      dictionaryEntries: [
        {
          id: 'apple',
          en: 'apple',
          pt: 'maçã',
          pos: ['n'],
          level: 'basic',
        },
      ],
    },
  });

  assert.ok(result.routes.includes('/dicionario/basico'));
  assert.ok(result.routes.includes('/dicionario/intermediario'));
  assert.ok(result.routes.includes('/dicionario/avancado'));
  assert.ok(result.routes.includes('/dicionario/indice/a'));
  assert.ok(!result.routes.includes('/dicionario/indice/z'));

  const letter = fs.readFileSync(
    path.join(dist, 'dicionario', 'indice', 'a', 'index.html'),
    'utf8',
  );
  assert.ok(letter.includes('Palavras com a letra A'));
  assert.ok(letter.includes('Básico — 1 palavras'));
  assert.ok(letter.includes('apple'));
  assert.ok(letter.includes('pt">maçã') || letter.includes('maçã'));
  assert.ok(letter.includes('href="/dicionario?busca=apple"'));

  const level = fs.readFileSync(
    path.join(dist, 'dicionario', 'basico', 'index.html'),
    'utf8',
  );
  assert.ok(level.includes('canonical" href="https://ex.com/dicionario/basico"'));
  assert.ok(level.includes('apple'));
});

test('SEO-R01: filePathForRoute mapeia rota para index.html do diretório', () => {
  assert.equal(
    filePathForRoute('/d', '/'),
    path.join('/d', 'index.html'),
  );
  assert.equal(
    filePathForRoute('/d', '/temas/cores'),
    path.join('/d', 'temas', 'cores', 'index.html'),
  );
});
