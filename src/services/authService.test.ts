import assert from 'node:assert/strict';
import { beforeEach, test, vi } from 'vitest';
import {
  getAuthState,
  isAuthenticated,
  isGoogleLoginAvailable,
  loginWithGoogleCredential,
  logout,
  refreshAuthState,
  setAuthState,
  subscribeAuthState,
} from './authService';

function jsonResponse(body: unknown, ok = true) {
  return {
    ok,
    json: async () => body,
  } as unknown as Response;
}

beforeEach(() => {
  vi.restoreAllMocks();
  setAuthState({
    authenticated: false,
    email: null,
    name: null,
    loading: true,
    authDisabled: false,
  });
});

test('AUT-R01: botão Google só é oferecido com VITE_GOOGLE_CLIENT_ID configurado', () => {
  assert.equal(
    isGoogleLoginAvailable(),
    Boolean(import.meta.env?.VITE_GOOGLE_CLIENT_ID),
  );
});

test('AUT-R04: /api/auth/me autenticado popula o estado da sessão', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      jsonResponse({ authenticated: true, email: 'ana@x.com', name: 'Ana' }),
    ),
  );
  await refreshAuthState();
  const state = getAuthState();
  assert.equal(state.authenticated, true);
  assert.equal(state.email, 'ana@x.com');
  assert.equal(state.loading, false);
  assert.ok(isAuthenticated());
});

test('AUT-R04: /api/auth/me anônimo ou falha de rede marca deslogado', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(jsonResponse({ authenticated: false })),
  );
  await refreshAuthState();
  assert.equal(getAuthState().authenticated, false);

  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
  await refreshAuthState();
  assert.equal(getAuthState().authenticated, false);
  assert.equal(getAuthState().loading, false);
});

test('AUT-R02: login posta o credential e ativa a sessão', async () => {
  const fetchMock = vi.fn().mockResolvedValue(
    jsonResponse({ authenticated: true, email: 'bob@x.com', name: 'Bob' }),
  );
  vi.stubGlobal('fetch', fetchMock);
  await loginWithGoogleCredential('id-token-abc');
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  assert.equal(url, '/api/auth/google');
  assert.equal(init.method, 'POST');
  assert.deepEqual(JSON.parse(init.body as string), {
    credential: 'id-token-abc',
  });
  assert.equal(getAuthState().authenticated, true);
  assert.equal(getAuthState().email, 'bob@x.com');
});

test('AUT-R02: login rejeitado propaga erro sem autenticar', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(jsonResponse({ error: {} }, false)),
  );
  await assert.rejects(() => loginWithGoogleCredential('bad'));
  assert.equal(getAuthState().authenticated, false);
});

test('AUT-R04: logout limpa o estado mesmo se a rede falhar', async () => {
  setAuthState({ authenticated: true, email: 'a@b.c', loading: false });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
  await logout();
  assert.equal(getAuthState().authenticated, false);
  assert.equal(getAuthState().email, null);
});

test('AUT-R07: subscribeAuthState notifica mudanças de sessão', async () => {
  let calls = 0;
  const unsubscribe = subscribeAuthState(() => {
    calls += 1;
  });
  setAuthState({ authenticated: true });
  setAuthState({ authenticated: false });
  unsubscribe();
  setAuthState({ authenticated: true });
  assert.equal(calls, 2);
});
