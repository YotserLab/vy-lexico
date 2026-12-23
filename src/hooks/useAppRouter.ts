import { useCallback, useEffect, useState } from 'react';
import {
  AppView,
  pathForTheme,
  pathForView,
  routeForPath,
} from '../services/appRoutes';
import type { AppRouteState } from '../services/appRoutes';

export interface AppRouter {
  readonly activeView: AppView;
  readonly activeThemeId: string | null;
  readonly activeDictionaryLevel: string | null;
  readonly activeDictionaryLetter: string | null;
  readonly route: AppRouteState;
  navigateToView: (view: AppView, query?: string) => void;
  navigateToTheme: (themeId: string | null) => void;
  navigateToDictionaryIndex: (letter: string) => void;
  navigateToDictionaryLevel: (slug: string) => void;
}

export function useAppRouter(): AppRouter {
  const [route, setRoute] = useState(() => routeForPath(window.location.pathname));

  useEffect(() => {
    const syncWithLocation = () => {
      setRoute(routeForPath(window.location.pathname));
    };
    window.addEventListener('popstate', syncWithLocation);
    return () => window.removeEventListener('popstate', syncWithLocation);
  }, []);

  const pushPath = (path: string) => {
    const target = `${window.location.pathname}${window.location.search}`;
    if (target !== path) {
      window.history.pushState({}, '', path);
    }
  };

  // LEX-R14: navegação interna pode atualizar o parâmetro ?busca= da URL
  const navigateToView = useCallback((view: AppView, query = '') => {
    setRoute(routeForPath(pathForView(view)));
    pushPath(`${pathForView(view)}${query}`);
  }, []);

  // THM-R08: navegação entre hub/subpáginas atualiza a URL sem recarregar o app.
  const navigateToTheme = useCallback((themeId: string | null) => {
    setRoute(routeForPath(pathForTheme(themeId)));
    pushPath(pathForTheme(themeId));
  }, []);

  // SEO-R03/SEO-R04: páginas de nível e de índice por letra são navegáveis sem reload
  const navigateToDictionaryIndex = useCallback((letter: string) => {
    const path = `/dicionario/indice/${letter}`;
    setRoute(routeForPath(path));
    pushPath(path);
  }, []);

  const navigateToDictionaryLevel = useCallback((slug: string) => {
    const path = `/dicionario/${slug}`;
    setRoute(routeForPath(path));
    pushPath(path);
  }, []);

  return {
    activeView: route.view,
    activeThemeId: route.themeId,
    activeDictionaryLevel: route.dictionaryLevel,
    activeDictionaryLetter: route.dictionaryLetter,
    route,
    navigateToView,
    navigateToTheme,
    navigateToDictionaryIndex,
    navigateToDictionaryLevel,
  };
}
