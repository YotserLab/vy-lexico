import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'vitest';

const repoRoot = path.resolve(__dirname, '../..');

test('SEO-R12: views públicas e internas são carregadas via React.lazy (code splitting por rota)', () => {
  const appSource = fs.readFileSync(
    path.join(repoRoot, 'src/App.tsx'),
    'utf-8',
  );
  for (const view of [
    'HomeView',
    'StudyWorkspace',
    'DictionaryView',
    'DictionaryIndexView',
    'RetentionView',
    'ThemesView',
    'PastVerbsGuideView',
    'SettingsView',
  ]) {
    assert.match(
      appSource,
      new RegExp(`const ${view} = lazy\\(`),
      `${view} deveria ser lazy`,
    );
  }
});

test('SEO-R12: dados raw de enriquecimento não são importados estaticamente pelo catálogo', () => {
  const catalogSource = fs.readFileSync(
    path.join(repoRoot, 'src/data/dictionaryCatalog.ts'),
    'utf-8',
  );
  assert.equal(
    /import\s+\{[^}]*_ENRICHMENT_RAW[^}]*\}\s+from/.test(catalogSource),
    false,
    'dictionaryCatalog não deve importar ENRICHMENT_RAW estaticamente',
  );
});

test('SEO-R13: HTMLs pré-renderizados e 404.html ficam fora do precache do service worker', () => {
  const viteConfig = fs.readFileSync(
    path.join(repoRoot, 'vite.config.ts'),
    'utf-8',
  );
  const ignoresBlock = viteConfig.match(/globIgnores:\s*\[([^\]]+)\]/);
  assert.ok(ignoresBlock, 'globIgnores deve existir no workbox config');
  for (const pattern of [
    '404.html',
    'temas/**/index.html',
    'dicionario/**/index.html',
    'verbos-passado/index.html',
  ]) {
    assert.ok(
      ignoresBlock[1].includes(`'${pattern}'`),
      `globIgnores deve conter ${pattern}`,
    );
  }
});

test('SEO-R09: não existe _redirects splat — o fallback SPA é o 404.html nativo do Pages', () => {
  // Um splat /* tem precedência sobre todos os assets estáticos no Pages e
  // reescreveria até as páginas pré-renderizadas; o fallback correto é 404.html
  const redirectsPath = path.join(repoRoot, 'public/_redirects');
  if (fs.existsSync(redirectsPath)) {
    const redirects = fs.readFileSync(redirectsPath, 'utf8');
    assert.ok(!redirects.includes('/*'), '_redirects não pode ter regra splat');
  }
});
