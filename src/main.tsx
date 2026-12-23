import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';

async function cleanupDevServiceWorkers(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false;
  let hadRegistrations = false;

  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    if (registrations.length > 0) {
      hadRegistrations = true;
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      const swKeys = keys.filter((key) => key.startsWith('workbox-'));
      await Promise.all(swKeys.map((key) => caches.delete(key)));
    }
  } catch {
    // noop
  }

  return hadRegistrations;
}

async function bootstrap(): Promise<void> {
  if (import.meta.env.DEV) {
    const cleaned = await cleanupDevServiceWorkers();
    const hasRefreshPreamble =
      typeof (window as unknown as { $RefreshReg$?: unknown }).$RefreshReg$ ===
      'function';

    if ((cleaned || !hasRefreshPreamble) && !sessionStorage.getItem('dev_sw_reloaded')) {
      sessionStorage.setItem('dev_sw_reloaded', '1');
      window.location.reload();
      return;
    }
    sessionStorage.removeItem('dev_sw_reloaded');
  } else {
    registerSW({ immediate: true });
  }

  const { default: App } = await import('./App.tsx');
  createRoot(document.getElementById('root')!).render(<App />);
  // SEO-R10: o HTML pré-renderizado serviu como fallback sem JS; o React assume a rota
  document.getElementById('seo-fallback')?.remove();
}

void bootstrap();
