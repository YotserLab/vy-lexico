export type AppView = 'study' | 'dictionary' | 'retention' | 'settings';

const PATH_BY_VIEW: Record<AppView, string> = {
  study: '/estudar',
  dictionary: '/dicionario',
  retention: '/progresso',
  settings: '/ajustes',
};

export function pathForView(view: AppView): string {
  return PATH_BY_VIEW[view];
}

export function viewForPath(pathname: string): AppView {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const entry = (Object.entries(PATH_BY_VIEW) as [AppView, string][]).find(
    ([, path]) => path === normalized,
  );
  return entry?.[0] ?? 'study';
}
