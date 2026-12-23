import fs from 'node:fs';
import path from 'node:path';
import { dictionaryCatalog } from '../../src/data/dictionaryCatalog';
import { availableIndexLetters } from '../../src/data/dictionaryIndex';
import { STUDY_THEMES } from '../../src/data/studyThemes';
import {
  buildPublicRouteInventory,
  resolveSiteUrl,
  seoHeadFor,
} from '../../src/data/seoRoutes';
import type { SeoHead, SeoRoute } from '../../src/data/seoRoutes';
import {
  escapeHtml,
  fallbackContentFor,
  wrapFallback,
} from './staticContent';
import type { StaticContentContext } from './staticContent';

/**
 * Pré-render estático pós-build — SEO-R01/SEO-R02/SEO-R05/SEO-R06/SEO-R10/SEO-R11, D13.
 *
 * Lê o shell compilado em dist/index.html, injeta o head SEO de cada rota
 * pública e um fallback HTML navegável sem JavaScript, e grava
 * dist/<rota>/index.html. O shell original (noindex) vai para dist/404.html,
 * que o Pages serve como fallback quando nenhum arquivo estático casa a rota
 * (áreas internas do SPA e URLs desconhecidas).
 */

const META_TAGS_TO_STRIP = /<meta\s+(?:name|property)="(?:og|twitter):[^"]*"[^>]*>\s*/g;

// SEO-R05/SEO-R06: substitui title/description/robots do shell e injeta OG+Twitter+canonical
export function applySeoHead(templateHtml: string, head: SeoHead): string {
  let html = templateHtml.replace(
    /<title>[^<]*<\/title>/,
    `<title>${escapeHtml(head.title)}</title>`,
  );
  html = html.replace(
    /<meta\s+name="description"[^>]*>/,
    `<meta name="description" content="${escapeHtml(head.description)}" />`,
  );
  // O shell sai noindex por padrão; páginas públicas viram index,follow
  html = html.replace(
    /<meta\s+name="robots"[^>]*>/,
    `<meta name="robots" content="${head.robots}" />`,
  );
  html = html.replace(META_TAGS_TO_STRIP, '');

  const injected = [
    `<link rel="canonical" href="${escapeHtml(head.canonical)}" />`,
    ...Object.entries(head.og).map(
      ([property, content]) =>
        `<meta property="${property}" content="${escapeHtml(content)}" />`,
    ),
    ...Object.entries(head.twitter).map(
      ([name, content]) =>
        `<meta name="${name}" content="${escapeHtml(content)}" />`,
    ),
  ].join('\n    ');

  return html.replace('</head>', `    ${injected}\n  </head>`);
}

// SEO-R10: fallback visível sem JS dentro de #seo-fallback; React remove ao montar
export function injectFallback(html: string, innerHtml: string): string {
  const fallback = wrapFallback(innerHtml);
  if (html.includes('<div id="root"></div>')) {
    return html.replace('<div id="root"></div>', `<div id="root"></div>\n    ${fallback}`);
  }
  return html.replace('</body>', `    ${fallback}\n  </body>`);
}

export interface PrerenderOptions {
  readonly siteUrl?: string;
  readonly contentContext?: Partial<StaticContentContext>;
  readonly includeDictionaryIndex?: boolean;
}

export interface PrerenderResult {
  readonly routes: readonly string[];
  readonly files: readonly string[];
}

export function renderPage(
  templateHtml: string,
  route: SeoRoute,
  siteUrl: string,
  context: StaticContentContext,
): string {
  const head = seoHeadFor(route, siteUrl);
  return injectFallback(
    applySeoHead(templateHtml, head),
    fallbackContentFor(route, context),
  );
}

export function filePathForRoute(distDir: string, routePath: string): string {
  if (routePath === '/') return path.join(distDir, 'index.html');
  return path.join(distDir, routePath.replace(/^\//, ''), 'index.html');
}

// SEO-R01/SEO-R08: inventário único de rotas públicas para pré-render e sitemap
export function collectPublicRoutes(
  includeDictionaryIndex: boolean,
): { readonly routes: readonly SeoRoute[]; readonly indexLetters: readonly string[] } {
  const indexLetters = includeDictionaryIndex
    ? availableIndexLetters(dictionaryCatalog.all)
    : [];
  const allRoutes = buildPublicRouteInventory({
    themeIds: STUDY_THEMES.map((theme) => theme.id),
    themeTitleById: Object.fromEntries(
      STUDY_THEMES.map((theme) => [theme.id, theme.title]),
    ),
    indexLetters,
    stats: { total: dictionaryCatalog.stats.total },
  });
  const routes = includeDictionaryIndex
    ? allRoutes
    : allRoutes.filter(
        (route) =>
          route.kind !== 'dictionary-level' &&
          route.kind !== 'dictionary-letter',
      );
  return { routes, indexLetters };
}

// SEO-R01: gera todos os HTMLs públicos a partir do inventário de rotas
export function runPrerender(
  distDir: string,
  options: PrerenderOptions = {},
): PrerenderResult {
  const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const siteUrl = resolveSiteUrl({ SITE_URL: options.siteUrl ?? process.env.SITE_URL });

  const collected = collectPublicRoutes(
    options.includeDictionaryIndex ?? false,
  );
  const indexLetters =
    options.contentContext?.indexLetters ?? collected.indexLetters;
  const routes = options.contentContext?.indexLetters
    ? collected.routes.filter(
        (route) =>
          route.kind !== 'dictionary-letter' ||
          options.contentContext!.indexLetters!.includes(
            route.path.split('/').pop() ?? '',
          ),
      )
    : collected.routes;

  const context: StaticContentContext = {
    totalWords: dictionaryCatalog.stats.total,
    indexLetters,
    dictionaryEntries: options.includeDictionaryIndex
      ? dictionaryCatalog.all
      : undefined,
    ...options.contentContext,
  };

  const files: string[] = [];
  for (const route of routes) {
    const target = filePathForRoute(distDir, route.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(
      target,
      renderPage(template, route, siteUrl, context),
    );
    files.push(target);
  }

  // SEO-R02/SEO-R09: o shell noindex vira o 404.html do Pages — fallback de
  // rotas internas do SPA e de URLs desconhecidas, sem _redirects splat
  fs.writeFileSync(path.join(distDir, '404.html'), template);

  return {
    routes: routes.map((route) => route.path),
    files,
  };
}

const invokedDirectly =
  process.argv[1] && import.meta.url === `file://${process.argv[1]}`;

if (invokedDirectly) {
  const distDir = path.resolve(process.cwd(), 'dist');
  const includeDictionaryIndex = process.argv.includes(
    '--with-dictionary-index',
  );
  const result = runPrerender(distDir, { includeDictionaryIndex });
  console.log(
    `[prerender] ${result.routes.length} páginas públicas geradas em ${distDir}`,
  );

  // SEO-R07/SEO-R08: robots.txt + sitemap.xml cobrem o mesmo inventário
  const { writeSeoArtifacts } = await import('./seoArtifacts');
  const collected = collectPublicRoutes(includeDictionaryIndex);
  writeSeoArtifacts(distDir, collected.routes);
  console.log('[prerender] robots.txt e sitemap.xml gerados');
}
