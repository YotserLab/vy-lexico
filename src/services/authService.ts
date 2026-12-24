/**
 * Estado de autenticação do cliente — AUT-R01/AUT-R06/AUT-R07.
 *
 * Login opcional via Google Identity Services: o botão oficial renderiza o
 * fluxo Google e devolve um ID token ({credential}), validado pelo backend em
 * POST /api/auth/google que emite o cookie de sessão. Sem sessão o app segue
 * funcional; a pronúncia cai na voz do navegador (speechService pula a rede).
 */

export interface ClientAuthState {
  readonly authenticated: boolean;
  readonly email: string | null;
  readonly name: string | null;
  readonly loading: boolean;
  readonly authDisabled: boolean;
}

interface GoogleCredentialResponse {
  readonly credential?: string;
}

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
  }): void;
  renderButton(element: HTMLElement, options: Record<string, unknown>): void;
}

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

const ANONYMOUS_STATE: ClientAuthState = {
  authenticated: false,
  email: null,
  name: null,
  loading: false,
  authDisabled: false,
};

let state: ClientAuthState = { ...ANONYMOUS_STATE, loading: true };
const listeners = new Set<() => void>();
let initPromise: Promise<void> | null = null;
let gsiPromise: Promise<GoogleAccountsId> | null = null;

// AUT-R07: estado reativo para a UI refletir login/logout sem recarregar
export function setAuthState(next: Partial<ClientAuthState>): void {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

export function getAuthState(): ClientAuthState {
  return state;
}

export function getServerAuthState(): ClientAuthState {
  return ANONYMOUS_STATE;
}

export function subscribeAuthState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isAuthenticated(): boolean {
  return state.authenticated;
}

export function isGoogleLoginAvailable(): boolean {
  return Boolean(import.meta.env?.VITE_GOOGLE_CLIENT_ID);
}

// AUT-R04: consulta o estado da sessão no backend
export async function refreshAuthState(): Promise<void> {
  try {
    const response = await fetch('/api/auth/me', { method: 'GET' });
    if (!response.ok) {
      setAuthState({ ...ANONYMOUS_STATE });
      return;
    }
    const data = (await response.json()) as {
      authenticated?: boolean;
      email?: string;
      name?: string;
      authDisabled?: boolean;
    };
    setAuthState({
      authenticated: data.authenticated === true,
      email: typeof data.email === 'string' ? data.email : null,
      name: typeof data.name === 'string' ? data.name : null,
      loading: false,
      authDisabled: data.authDisabled === true,
    });
  } catch {
    setAuthState({ ...ANONYMOUS_STATE });
  }
}

export function initAuth(): Promise<void> {
  if (!initPromise) {
    initPromise = refreshAuthState();
  }
  return initPromise;
}

// AUT-R02: o credential do Google vai ao backend; cookie de sessão volta
export async function loginWithGoogleCredential(
  credential: string,
): Promise<void> {
  const response = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  });
  if (!response.ok) {
    throw new Error('Falha ao entrar com Google.');
  }
  const data = (await response.json()) as { email?: string; name?: string };
  setAuthState({
    authenticated: true,
    email: typeof data.email === 'string' ? data.email : null,
    name: typeof data.name === 'string' ? data.name : null,
    loading: false,
  });
}

// AUT-R04: logout expira o cookie e volta ao modo anônimo
export async function logout(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // sem rede: o cookie expira sozinho; o estado local já limpa a sessão
  } finally {
    setAuthState({ ...ANONYMOUS_STATE });
  }
}

function loadGoogleIdentityServices(): Promise<GoogleAccountsId> {
  if (gsiPromise) return gsiPromise;
  gsiPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_URL}"]`,
    );
    const resolveWhenReady = () => {
      const gsi = (
        window as unknown as {
          google?: { accounts?: { id?: GoogleAccountsId } };
        }
      ).google?.accounts?.id;
      if (gsi) resolve(gsi);
      else reject(new Error('Google Identity Services não inicializou.'));
    };
    if (existing) {
      existing.addEventListener('load', resolveWhenReady, { once: true });
      existing.addEventListener('error', () =>
        reject(new Error('Falha ao carregar Google Identity Services.')),
      );
      resolveWhenReady();
      return;
    }
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', resolveWhenReady, { once: true });
    script.addEventListener('error', () =>
      reject(new Error('Falha ao carregar Google Identity Services.')),
    );
    document.head.appendChild(script);
  });
  return gsiPromise;
}

// SYN-R04: consumidores fora do fluxo de login (driveSync) garantem o script GIS
export function ensureGoogleScriptLoaded(): Promise<void> {
  const accounts = (globalThis as { google?: { accounts?: unknown } }).google
    ?.accounts;
  if (accounts) return Promise.resolve();
  return loadGoogleIdentityServices().then(() => undefined);
}

// AUT-R01: botão oficial do Google renderizado dentro do container dado
export async function renderGoogleSignInButton(
  container: HTMLElement,
): Promise<void> {
  const clientId = import.meta.env?.VITE_GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new Error('VITE_GOOGLE_CLIENT_ID não configurado.');
  }
  const gsi = await loadGoogleIdentityServices();
  container.innerHTML = '';
  gsi.initialize({
    client_id: clientId,
    callback: (response) => {
      if (response.credential) {
        void loginWithGoogleCredential(response.credential).catch(() => {
          setAuthState({ ...ANONYMOUS_STATE });
        });
      }
    },
  });
  gsi.renderButton(container, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: 'signin_with',
    locale: 'pt-BR',
  });
}
