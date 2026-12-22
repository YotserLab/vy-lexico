import { useCallback, useEffect, useState } from 'react';
import {
  AppView,
  pathForTheme,
  pathForView,
  routeForPath,
} from '../services/appRoutes';

export function useAppRouter(): {
  activeView: AppView;
  activeThemeId: string | null;
  navigateToView: (view: AppView) => void;
  navigateToTheme: (themeId: string | null) => void;
} {
  const [route, setRoute] = useState(() => routeForPath(window.location.pathname));

  useEffect(() => {
    const syncWithLocation = () => {
      setRoute(routeForPath(window.location.pathname));
    };
    window.addEventListener('popstate', syncWithLocation);
    return () => window.removeEventListener('popstate', syncWithLocation);
  }, []);

  const pushPath = (path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  };

  const navigateToView = useCallback((view: AppView) => {
    setRoute({ view, themeId: null });
    pushPath(pathForView(view));
  }, []);

  // THM-R08: navegação entre hub/subpáginas atualiza a URL sem recarregar o app.
  const navigateToTheme = useCallback((themeId: string | null) => {
    setRoute({ view: 'themes', themeId });
    pushPath(pathForTheme(themeId));
  }, []);

  return {
    activeView: route.view,
    activeThemeId: route.themeId,
    navigateToView,
    navigateToTheme,
  };
}
