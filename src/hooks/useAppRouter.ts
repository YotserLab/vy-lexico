import { useCallback, useEffect, useState } from 'react';
import { AppView, pathForView, viewForPath } from '../services/appRoutes';

export function useAppRouter(): {
  activeView: AppView;
  navigateToView: (view: AppView) => void;
} {
  const [activeView, setActiveView] = useState<AppView>(() =>
    viewForPath(window.location.pathname),
  );

  useEffect(() => {
    const syncWithLocation = () => {
      setActiveView(viewForPath(window.location.pathname));
    };
    window.addEventListener('popstate', syncWithLocation);
    return () => window.removeEventListener('popstate', syncWithLocation);
  }, []);

  const navigateToView = useCallback((view: AppView) => {
    setActiveView(view);
    const path = pathForView(view);
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  }, []);

  return { activeView, navigateToView };
}
