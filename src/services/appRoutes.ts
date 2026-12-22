export type AppView = 'study' | 'dictionary' | 'retention' | 'past-verbs' | 'themes' | 'settings';

export interface AppRouteState {
  readonly view: AppView;
  readonly themeId: string | null;
}

const PATH_BY_VIEW: Record<AppView, string> = {
  study: '/estudar',
  dictionary: '/dicionario',
  retention: '/progresso',
  'past-verbs': '/verbos-passado',
  themes: '/temas',
  settings: '/ajustes',
};

export function pathForView(view: AppView): string {
  return PATH_BY_VIEW[view];
}

export function pathForTheme(themeId: string | null): string {
  return themeId ? `/temas/${themeId}` : '/temas';
}

// THM-R02: /temas/<id> é rota direta de subpágina; ids inválidos são tratados na view.
export function routeForPath(pathname: string): AppRouteState {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/temas') {
    return { view: 'themes', themeId: null };
  }
  const themeMatch = normalized.match(/^\/temas\/([a-z0-9-]+)$/);
  if (themeMatch) {
    return { view: 'themes', themeId: themeMatch[1] };
  }

  const entry = (Object.entries(PATH_BY_VIEW) as [AppView, string][]).find(
    ([, path]) => path === normalized,
  );
  return { view: entry?.[0] ?? 'study', themeId: null };
}

export function viewForPath(pathname: string): AppView {
  return routeForPath(pathname).view;
}
