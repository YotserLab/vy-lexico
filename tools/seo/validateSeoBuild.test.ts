import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, test } from 'vitest';
import { collectPublicRoutes, filePathForRoute, runPrerender } from './prerender';
import { writeSeoArtifacts } from './seoArtifacts';

const SITE_URL = 'https://vy-lexico.pages.dev';
const INTERNAL_PATHS = ['/estudar', '/progresso', '/ajustes'];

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

const tmpDirs: string[] = [];

function buildDist(): { dir: string; routes: readonly string[] } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-validate-'));
  fs.writeFileSync(path.join(dir, 'index.html'), TEMPLATE);
  const result = runPrerender(dir, {
    siteUrl: SITE_URL,
    includeDictionaryIndex: true,
  });
  const collected = collectPublicRoutes(true);
  writeSeoArtifacts(dir, collected.routes, {
    siteUrl: SITE_URL,
    lastmod: '2025-01-15',
  });
  tmpDirs.push(dir);
  return { dir, routes: result.routes };
}

afterEach(() => {
  while (tmpDirs.length) {
    fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true });
  }
});

function extractTag(html: string, pattern: RegExp): string | null {
  return html.match(pattern)?.[1] ?? null;
}

test('SEO-R01: toda rota pública tem index.html com conteúdo principal legível sem JS', () => {
  const { dir, routes } = buildDist();
  assert.ok(routes.length > 60, `inventário inesperadamente pequeno: ${routes.length}`);
  for (const route of routes) {
    const file = filePathForRoute(dir, route);
    assert.ok(fs.existsSync(file), `faltando HTML de ${route}`);
    const html = fs.readFileSync(file, 'utf8');
    const fallbackAt = html.indexOf('id="seo-fallback"');
    assert.ok(fallbackAt >= 0, `${route}: sem #seo-fallback`);
    const text = html
      .slice(fallbackAt)
      .replace(/<script[\s\S]*?<\/script>/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .trim();
    assert.ok(text.length > 80, `${route}: fallback sem conteúdo editorial`);
  }
});

test('SEO-R05: title único ≤60, description única ≤160 e canonical absoluto por rota', () => {
  const { dir, routes } = buildDist();
  const titles = new Map<string, string>();
  const descriptions = new Map<string, string>();
  for (const route of routes) {
    const html = fs.readFileSync(filePathForRoute(dir, route), 'utf8');
    const title = extractTag(html, /<title>([^<]+)<\/title>/);
    const description = extractTag(
      html,
      /<meta name="description" content="([^"]+)"/,
    );
    const canonical = extractTag(
      html,
      /<link rel="canonical" href="([^"]+)"/,
    );
    assert.ok(title, `${route}: sem title`);
    assert.ok(title!.length <= 60, `${route}: title com ${title!.length} chars`);
    assert.ok(description, `${route}: sem description`);
    assert.ok(
      description!.length <= 160,
      `${route}: description com ${description!.length} chars`,
    );
    assert.ok(
      canonical?.startsWith(`${SITE_URL}/`),
      `${route}: canonical não absoluto: ${canonical}`,
    );
    assert.ok(
      !canonical!.includes('?'),
      `${route}: canonical com query: ${canonical}`,
    );
    assert.equal(titles.get(title!), undefined, `title duplicado: ${title}`);
    titles.set(title!, route);
    assert.equal(
      descriptions.get(description!),
      undefined,
      `description duplicada: ${description} (${route} vs ${descriptions.get(description!)})`,
    );
    descriptions.set(description!, route);
  }
});

test('SEO-R08/SEO-R09: sitemap.xml lista só rotas públicas existentes com loc absoluto e lastmod', () => {
  const { dir, routes } = buildDist();
  const xml = fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

  assert.equal(locs.length, routes.length, 'sitemap deve cobrir exatamente o inventário');
  const locSet = new Set(locs);
  for (const route of routes) {
    const expected = `${SITE_URL}${route}`;
    assert.ok(locSet.has(expected), `sitemap sem ${expected}`);
    assert.ok(fs.existsSync(filePathForRoute(dir, route)), `rota ${route} sem HTML`);
  }
  for (const loc of locs) {
    assert.ok(loc.startsWith('https://'), `loc não absoluto: ${loc}`);
  }
  assert.ok(
    [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].every(
      (m) => m[1] === '2025-01-15',
    ),
    'lastmod deve ser a data do build em todas as entradas',
  );
  for (const internalPath of INTERNAL_PATHS) {
    assert.ok(
      !locSet.has(`${SITE_URL}${internalPath}`),
      `rota interna ${internalPath} vazou no sitemap`,
    );
  }
});

test('SEO-R09: URLs inexistentes caem no shell noindex (sem entrada no inventário)', () => {
  const { dir, routes } = buildDist();
  assert.ok(!routes.includes('/temas/tema-inexistente'));
  assert.ok(!routes.some((route) => route.startsWith('/dicionario/indice/') && !fs.existsSync(filePathForRoute(dir, route))));

  const shell = fs.readFileSync(path.join(dir, 'shell.html'), 'utf8');
  assert.ok(shell.includes('content="noindex"'), 'shell servido via _redirects deve ser noindex');
});

test('SEO-R10: fallback fica após #root e oferece links navegáveis', () => {
  const { dir, routes } = buildDist();
  for (const route of routes) {
    const html = fs.readFileSync(filePathForRoute(dir, route), 'utf8');
    const rootAt = html.indexOf('id="root"');
    const fallbackAt = html.indexOf('id="seo-fallback"');
    assert.ok(rootAt >= 0 && fallbackAt > rootAt, `${route}: ordem root→fallback quebrada`);
    assert.ok(/href="\/[^"#]/.test(html), `${route}: fallback sem link interno`);
    assert.ok(
      !/href="(javascript:|#)/.test(html),
      `${route}: link não navegável no fallback`,
    );
  }
});
