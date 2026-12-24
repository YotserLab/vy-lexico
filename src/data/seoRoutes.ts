/**
 * Inventário e metadados das rotas públicas indexáveis — SEO-R01/R05/R06/R11.
 *
 * A home /, o hub de temas e cada tema registrado, o guia de verbos no passado,
 * o dicionário e as páginas de nível/índice por letra são pré-renderizadas em
 * build; /estudar, /progresso e /ajustes são áreas internas noindex e ficam
 * fora daqui e do sitemap.
 */

// SEO-R11: SITE_URL configurável em build; fallback documentado e absoluto
export const DEFAULT_SITE_URL = 'https://vy-lexico.pages.dev';
export const SOCIAL_IMAGE_PATH = '/img/social/og-default.png';
export const SOCIAL_IMAGE_WIDTH = '1200';
export const SOCIAL_IMAGE_HEIGHT = '630';
export const SITE_NAME = 'VY Lexico';
export const SITE_LOCALE = 'pt_BR';

export const TITLE_MAX_LENGTH = 60;
export const DESCRIPTION_MAX_LENGTH = 160;

// SEO-R02: áreas internas noindex — rastreáveis (o crawler precisa ler o noindex)
export const INTERNAL_PATHS = ['/estudar', '/progresso', '/ajustes'] as const;

export type PublicRouteKind =
  | 'home'
  | 'themes'
  | 'theme'
  | 'past-verbs'
  | 'dictionary'
  | 'dictionary-level'
  | 'dictionary-letter'
  | 'privacy'
  | 'terms';

export interface SeoRoute {
  readonly path: string;
  readonly kind: PublicRouteKind;
  readonly title: string;
  readonly description: string;
}

export interface SiteUrlEnv {
  readonly SITE_URL?: string;
}

// SEO-R11: sem SITE_URL usa o fallback documentado; nunca emite URL relativa
export function resolveSiteUrl(env: SiteUrlEnv = {}): string {
  const configured = env.SITE_URL?.trim();
  return (configured && configured.length > 0 ? configured : DEFAULT_SITE_URL)
    .replace(/\/+$/, '');
}

export function absoluteUrl(siteUrl: string, path: string): string {
  return `${resolveSiteUrl({ SITE_URL: siteUrl })}${path === '/' ? '/' : path}`;
}

// SEO-R05: canonical absoluto sem query; só a home conserva a barra final
export function canonicalPath(path: string): string {
  const bare = path.split('?')[0].split('#')[0];
  if (bare === '/' || bare === '') return '/';
  return bare.replace(/\/+$/, '');
}

export interface DictionaryLevelSlug {
  readonly slug: string;
  readonly level: 'basic' | 'intermediate' | 'advanced';
  readonly label: string;
}

// SEO-R03: 3 páginas de nível geradas do mesmo catálogo
export const DICTIONARY_LEVEL_SLUGS: readonly DictionaryLevelSlug[] = [
  { slug: 'basico', level: 'basic', label: 'Básico' },
  { slug: 'intermediario', level: 'intermediate', label: 'Intermediário' },
  { slug: 'avancado', level: 'advanced', label: 'Avançado' },
];

export function levelSlugFor(
  slug: string,
): DictionaryLevelSlug | undefined {
  return DICTIONARY_LEVEL_SLUGS.find((entry) => entry.slug === slug);
}

export const NON_ALPHA_LETTER = '0-9';

// SEO-R04: letra do índice = primeira letra a-z normalizada sem acento; fora de a-z → 0-9
export function indexLetterFor(word: string): string {
  const first = word
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .charAt(0);
  return /^[a-z]$/.test(first) ? first : NON_ALPHA_LETTER;
}

// SEO-R04: letras sem entradas não geram página nem entram no sitemap
export function dictionaryIndexLetters(
  words: readonly string[],
): readonly string[] {
  const letters = new Set(words.map(indexLetterFor));
  return [...letters].sort((a, b) => {
    if (a === NON_ALPHA_LETTER) return 1;
    if (b === NON_ALPHA_LETTER) return -1;
    return a.localeCompare(b);
  });
}

interface InventoryOptions {
  readonly themeIds: readonly string[];
  readonly themeTitleById?: Readonly<Record<string, string>>;
  readonly indexLetters: readonly string[];
  readonly stats?: { readonly total: number };
}

// SEO-R01: inventário único das rotas públicas alimentado pelo pré-render e pelo sitemap
export function buildPublicRouteInventory(
  options: InventoryOptions,
): readonly SeoRoute[] {
  const total = options.stats?.total;
  const totalLabel = total
    ? `${total.toLocaleString('pt-BR')} palavras`
    : 'milhares de palavras';

  const routes: SeoRoute[] = [
    {
      path: '/',
      kind: 'home',
      title: 'VY Lexico — Dicionário e Memória EN–PT',
      description:
        `Dicionário inglês-português com ${totalLabel} em 3 níveis e estudo diário com repetição espaçada offline.`,
    },
    {
      path: '/dicionario',
      kind: 'dictionary',
      title: 'Dicionário EN–PT — VY Lexico',
      description:
        `Busque ${totalLabel} em inglês-português por nível básico, intermediário e avançado, com pronúncia e exemplos.`,
    },
    ...DICTIONARY_LEVEL_SLUGS.map(
      ({ slug, label }): SeoRoute => ({
        path: `/dicionario/${slug}`,
        kind: 'dictionary-level',
        title: `Palavras de nível ${label.toLowerCase()} — VY Lexico`,
        description: `Todas as palavras em inglês de nível ${label.toLowerCase()} do dicionário VY Lexico, com tradução e pronúncia.`,
      }),
    ),
    ...options.indexLetters.map(
      (letter): SeoRoute => ({
        path: `/dicionario/indice/${letter}`,
        kind: 'dictionary-letter',
        title:
          letter === NON_ALPHA_LETTER
            ? 'Palavras fora de A–Z — VY Lexico'
            : `Palavras com a letra ${letter.toUpperCase()} — VY Lexico`,
        description:
          letter === NON_ALPHA_LETTER
            ? 'Índice EN–PT das entradas que começam com número ou símbolo, agrupadas por nível.'
            : `Índice EN–PT das palavras que começam com a letra ${letter.toUpperCase()}, agrupadas por nível.`,
      }),
    ),
    {
      path: '/temas',
      kind: 'themes',
      title: 'Temas de vocabulário — VY Lexico',
      description:
        'Listas temáticas de vocabulário inglês-português para estudar por situação do dia a dia.',
    },
    ...options.themeIds.map((id): SeoRoute => {
      const themeTitle = options.themeTitleById?.[id] ?? id;
      return {
        path: `/temas/${id}`,
        kind: 'theme',
        title: `${themeTitle} — Temas — VY Lexico`,
        description: `Vocabulário inglês-português do tema "${themeTitle}" para memorizar com o VY Lexico.`,
      };
    }),
    {
      path: '/verbos-passado',
      kind: 'past-verbs',
      title: 'Verbos no passado em inglês — VY Lexico',
      description:
        'Guia dos verbos no passado em inglês: regulares com -ed e os irregulares mais usados, com exemplos EN–PT.',
    },
    {
      path: '/privacidade',
      kind: 'privacy',
      title: 'Política de Privacidade — VY Lexico',
      description:
        'Como o VY Lexico trata seus dados: progresso no dispositivo, login Google opcional e sincronização no seu Drive.',
    },
    {
      path: '/termos',
      kind: 'terms',
      title: 'Termos de Uso — VY Lexico',
      description:
        'Termos de uso do VY Lexico: app gratuito de estudo de vocabulário inglês-português, sem garantias.',
    },
  ];

  return routes;
}

export interface SeoHead {
  readonly title: string;
  readonly description: string;
  readonly canonical: string;
  readonly robots: 'index,follow' | 'noindex';
  readonly og: Readonly<Record<string, string>>;
  readonly twitter: Readonly<Record<string, string>>;
}

// SEO-R05/SEO-R06: head completo por rota pública — title ≤60, description ≤160, URLs absolutas
export function seoHeadFor(route: SeoRoute, siteUrl?: string): SeoHead {
  const base = resolveSiteUrl(siteUrl ? { SITE_URL: siteUrl } : {});
  const url = `${base}${canonicalPath(route.path)}`;
  const image = `${base}${SOCIAL_IMAGE_PATH}`;
  return {
    title: route.title.slice(0, TITLE_MAX_LENGTH),
    description: route.description.slice(0, DESCRIPTION_MAX_LENGTH),
    canonical: url,
    robots: 'index,follow',
    og: {
      'og:title': route.title.slice(0, TITLE_MAX_LENGTH),
      'og:description': route.description.slice(0, DESCRIPTION_MAX_LENGTH),
      'og:type': 'website',
      'og:url': url,
      'og:image': image,
      'og:image:width': SOCIAL_IMAGE_WIDTH,
      'og:image:height': SOCIAL_IMAGE_HEIGHT,
      'og:locale': SITE_LOCALE,
      'og:site_name': SITE_NAME,
    },
    twitter: {
      'twitter:card': 'summary_large_image',
      'twitter:title': route.title.slice(0, TITLE_MAX_LENGTH),
      'twitter:description': route.description.slice(0, DESCRIPTION_MAX_LENGTH),
      'twitter:image': image,
    },
  };
}
