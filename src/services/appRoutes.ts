import { levelSlugFor } from '../data/seoRoutes';

export type AppView =
  | 'home'
  | 'study'
  | 'dictionary'
  | 'retention'
  | 'past-verbs'
  | 'themes'
  | 'settings'
  | 'privacy'
  | 'terms'
  | 'notfound';

export interface AppRouteState {
  readonly view: AppView;
  readonly themeId: string | null;
  readonly dictionaryLevel: string | null;
  readonly dictionaryLetter: string | null;
}

const PATH_BY_VIEW: Partial<Record<AppView, string>> = {
  home: '/',
  study: '/estudar',
  dictionary: '/dicionario',
  retention: '/progresso',
  'past-verbs': '/verbos-passado',
  themes: '/temas',
  settings: '/ajustes',
  privacy: '/privacidade',
  terms: '/termos',
};

export function pathForView(view: AppView): string {
  return PATH_BY_VIEW[view] ?? '/';
}

export function pathForTheme(themeId: string | null): string {
  return themeId ? `/temas/${themeId}` : '/temas';
}

const INDEX_LETTER_PATH = /^[a-z]$|^0-9$/;

function state(
  view: AppView,
  extra: Partial<AppRouteState> = {},
): AppRouteState {
  return {
    view,
    themeId: null,
    dictionaryLevel: null,
    dictionaryLetter: null,
    ...extra,
  };
}

// THM-R02: /temas/<id> é rota direta de subpágina; ids inválidos são tratados na view.
// SEO-R02/SEO-R09: / é a landing pública; URL desconhecida cai em notfound (noindex)
// SEO-R03/SEO-R04: /dicionario/<nivel> e /dicionario/indice/<letra> são rotas públicas
export function routeForPath(pathname: string): AppRouteState {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/') {
    return state('home');
  }
  if (normalized === '/temas') {
    return state('themes');
  }
  const themeMatch = normalized.match(/^\/temas\/([a-z0-9-]+)$/);
  if (themeMatch) {
    return state('themes', { themeId: themeMatch[1] });
  }
  if (normalized === '/dicionario') {
    return state('dictionary');
  }
  const letterMatch = normalized.match(/^\/dicionario\/indice\/([a-z0-9-]+)$/);
  if (letterMatch) {
    return INDEX_LETTER_PATH.test(letterMatch[1])
      ? state('dictionary', { dictionaryLetter: letterMatch[1] })
      : state('notfound');
  }
  const levelMatch = normalized.match(/^\/dicionario\/([a-z0-9-]+)$/);
  if (levelMatch && levelSlugFor(levelMatch[1])) {
    return state('dictionary', { dictionaryLevel: levelMatch[1] });
  }

  const entry = (Object.entries(PATH_BY_VIEW) as [AppView, string][]).find(
    ([, path]) => path === normalized,
  );
  return entry ? state(entry[0]) : state('notfound');
}

export function viewForPath(pathname: string): AppView {
  return routeForPath(pathname).view;
}
