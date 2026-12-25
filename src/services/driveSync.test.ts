import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  disableDriveSync,
  enableDriveSync,
  getDriveSyncStatus,
  getRemoteStatus,
  isDriveSyncEnabled,
  markLocalWrite,
  pullIfNewer,
  pushNow,
  pushSnapshot,
  setPrimaryDevice,
  __resetDriveSyncForTests,
} from './driveSync';
import { setAuthState } from './authService';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockGisToken(token = 'drive-token') {
  (
    globalThis as unknown as {
      google: { accounts: { oauth2: { initTokenClient: unknown } } };
    }
  ).google = {
    accounts: {
      oauth2: {
        initTokenClient: (config: {
          callback: (r: { access_token: string; expires_in: number }) => void;
        }) => ({
          requestAccessToken: () =>
            config.callback({ access_token: token, expires_in: 3600 }),
        }),
      },
    },
  };
}

describe('driveSync', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client-id');
    __resetDriveSyncForTests();
    mockGisToken();
    setAuthState({ authenticated: true, email: 'u@x.com', loading: false });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    __resetDriveSyncForTests();
    setAuthState({ authenticated: false });
  });

  test('SYN-R01: ativar sync sem login Google falha com orientação', async () => {
    setAuthState({ authenticated: false });
    await expect(enableDriveSync({})).rejects.toThrow('Entre com Google');
    expect(isDriveSyncEnabled()).toBe(false);
  });

  test('SYN-R01/SYN-R02: enable cria o arquivo no appDataFolder no primeiro upload', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, init });
        if (url.includes('uploadType')) {
          return jsonResponse({ id: 'file-1' });
        }
        return jsonResponse({ files: [] });
      }),
    );

    await enableDriveSync({ records: { w1: {} } });

    expect(isDriveSyncEnabled()).toBe(true);
    const create = calls.find((c) => c.url.includes('uploadType=multipart'));
    expect(create, 'arquivo criado no appDataFolder').toBeTruthy();
    expect(String(create!.init?.body)).toContain('appDataFolder');
    expect(String(create!.init?.body)).toContain('vy-lexico-progress.json');
    expect(getDriveSyncStatus().lastSyncAt).not.toBeNull();
  });

  test('SYN-R02: debounce agrupa saves consecutivos num upload só', async () => {
    const uploads: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('uploadType')) {
          uploads.push(url);
          return jsonResponse({ id: 'file-1' });
        }
        return jsonResponse({ files: [{ id: 'file-1' }] });
      }),
    );
    await enableDriveSync({});
    uploads.length = 0;

    pushSnapshot({ a: 1 });
    pushSnapshot({ a: 2 });
    pushSnapshot({ a: 3 });
    await vi.advanceTimersByTimeAsync(6000);

    expect(uploads.length, 'três saves → um upload debounced').toBe(1);
  });

  test('SYN-R02: falha de rede no upload registra erro sem quebrar o save', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('uploadType')) {
          return jsonResponse({ id: 'file-1' });
        }
        return jsonResponse({ files: [{ id: 'file-1' }] });
      }),
    );
    await enableDriveSync({});
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );

    pushSnapshot({ a: 1 });
    await vi.advanceTimersByTimeAsync(6000);

    const status = getDriveSyncStatus();
    expect(status.enabled).toBe(true);
    expect(status.lastError).toContain('offline');
  });

  test('SYN-R03: pull devolve snapshot remoto mais novo que a gravação local', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('alt=media')) {
          return jsonResponse({
            exportedAt: '2026-12-24T12:00:00.000Z',
            snapshot: { records: { remote: true } },
          });
        }
        if (url.includes('uploadType')) return jsonResponse({ id: 'f1' });
        return jsonResponse({ files: [{ id: 'f1' }] });
      }),
    );
    await enableDriveSync({});
    markLocalWrite('2026-12-24T10:00:00.000Z');

    const remote = await pullIfNewer();
    expect(remote).toEqual({ records: { remote: true } });
  });

  test('SYN-R03: remoto mais antigo que o local nunca sobrescreve', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('alt=media')) {
          return jsonResponse({
            exportedAt: '2026-12-24T08:00:00.000Z',
            snapshot: { stale: true },
          });
        }
        if (url.includes('uploadType')) return jsonResponse({ id: 'f1' });
        return jsonResponse({ files: [{ id: 'f1' }] });
      }),
    );
    await enableDriveSync({});
    markLocalWrite('2026-12-24T10:00:00.000Z');

    expect(await pullIfNewer()).toBeNull();
  });

  test('SYN-R04: token cacheado é reutilizado e renovado silenciosamente após expirar', async () => {
    const prompts: (string | undefined)[] = [];
    (
      globalThis as unknown as {
        google: { accounts: { oauth2: { initTokenClient: unknown } } };
      }
    ).google = {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            callback: (r: {
              access_token: string;
              expires_in: number;
            }) => void;
          }) => ({
            requestAccessToken: (opts?: { prompt?: string }) => {
              prompts.push(opts?.prompt);
              config.callback({ access_token: 'tok', expires_in: 60 });
            },
          }),
        },
      },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('alt=media')) {
          return jsonResponse({ exportedAt: '2026-12-24T12:00:00Z', snapshot: {} });
        }
        if (url.includes('uploadType')) return jsonResponse({ id: 'f1' });
        return jsonResponse({ files: [{ id: 'f1' }] });
      }),
    );
    await enableDriveSync({});
    prompts.length = 0;

    await pullIfNewer();
    expect(
      prompts.length === 0,
      'token em cache dispensa nova chamada',
    ).toBe(true);

    // expira o cache do token
    await vi.advanceTimersByTimeAsync(61 * 1000);
    await pullIfNewer();
    expect(
      JSON.stringify(prompts) === JSON.stringify(['']),
      'renovação silenciosa com prompt vazio',
    ).toBe(true);
  });

  function stubFetchWithRemote(exportedAtRef: { value: string }) {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('alt=media')) {
          return jsonResponse({
            exportedAt: exportedAtRef.value,
            snapshot: { records: { remote: true } },
          });
        }
        if (url.includes('uploadType')) return jsonResponse({ id: 'f1' });
        return jsonResponse({ files: [{ id: 'f1' }] });
      }),
    );
  }

  test('SYN-R07/SYN-R10: em conflito o remoto é devolvido para merge (união não perde o local)', async () => {
    const remoteAt = { value: '2026-12-24T10:00:00.000Z' };
    stubFetchWithRemote(remoteAt);
    await enableDriveSync({});
    // primeira sync: remoto 10h vence, lastSyncAt = 10h
    await pullIfNewer();
    // local grava depois da última sync; remoto avança para 12h (outro device)
    markLocalWrite('2026-12-24T11:00:00.000Z');
    remoteAt.value = '2026-12-24T12:00:00.000Z';
    setPrimaryDevice(true);

    const remote = await pullIfNewer();
    expect(
      remote,
      'remoto vai para o merge — o principal só desempata registros',
    ).toEqual({ records: { remote: true } });
  });

  test('SYN-R03: dispositivo não principal recebe o remoto mais novo para merge', async () => {
    const remoteAt = { value: '2026-12-24T10:00:00.000Z' };
    stubFetchWithRemote(remoteAt);
    await enableDriveSync({});
    await pullIfNewer();
    markLocalWrite('2026-12-24T11:00:00.000Z');
    remoteAt.value = '2026-12-24T12:00:00.000Z';

    const remote = await pullIfNewer();
    expect(remote).toEqual({ records: { remote: true } });
  });

  test('SYN-R04: falha silenciosa de token não abre consentimento em caminho automático', async () => {
    const prompts: (string | undefined)[] = [];
    (
      globalThis as unknown as {
        google: { accounts: { oauth2: { initTokenClient: unknown } } };
      }
    ).google = {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            callback: (r: {
              access_token?: string;
              expires_in?: number;
              error?: string;
            }) => void;
          }) => ({
            requestAccessToken: (opts?: { prompt?: string }) => {
              prompts.push(opts?.prompt);
              if (opts?.prompt === 'consent') {
                config.callback({ access_token: 'tok', expires_in: 3600 });
              } else {
                config.callback({ error: 'interaction_required' });
              }
            },
          }),
        },
      },
    };
    stubFetchWithRemote({ value: '2026-12-24T12:00:00.000Z' });
    await enableDriveSync({}); // ativação é interativa: já consentiu 'consent'
    prompts.length = 0;
    // expira o cache do token para forçar nova renovação
    await vi.advanceTimersByTimeAsync(3600 * 1000);

    // caminho automático: silent-only — nenhum popup de consentimento
    await pullIfNewer();
    expect(prompts, 'pull automático nunca pede consentimento').toEqual(['']);
    expect(getDriveSyncStatus().lastError).toBeTruthy();

    // gesto explícito (sync manual): pode escalar para consentimento
    const remote = await pullIfNewer(true);
    expect(remote).toEqual({ records: { remote: true } });
    expect(prompts).toEqual(['', '', 'consent']);
  });

  test('SYN-R04: sem token na sessão, caminho automático nem chama o GIS (sem popup no reload)', async () => {
    const prompts: (string | undefined)[] = [];
    (
      globalThis as unknown as {
        google: { accounts: { oauth2: { initTokenClient: unknown } } };
      }
    ).google = {
      accounts: {
        oauth2: {
          initTokenClient: () => ({
            requestAccessToken: (opts?: { prompt?: string }) => {
              prompts.push(opts?.prompt);
            },
          }),
        },
      },
    };
    stubFetchWithRemote({ value: '2026-12-24T12:00:00.000Z' });
    // sync ativada numa sessão anterior fica persistida no localStorage
    localStorage.setItem(
      'vy-drive-sync',
      JSON.stringify({ enabled: true, fileId: 'f1' }),
    );
    // simula cold start: módulo novo lê a config, mas nunca obteve token
    vi.resetModules();
    const fresh = await import('./driveSync');

    const remote = await fresh.pullIfNewer();
    expect(remote).toBeNull();
    expect(prompts, 'zero chamadas ao GIS — nenhum popup possível').toEqual([]);
    expect(fresh.getDriveSyncStatus().lastError).toContain('reautorização');
  });

  test('SYN-R08: getRemoteStatus devolve exportedAt e contagem de itens do snapshot remoto', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('alt=media')) {
          return jsonResponse({
            exportedAt: '2026-12-24T12:00:00.000Z',
            snapshot: { records: { w1: {}, w2: {}, w3: {} } },
          });
        }
        if (url.includes('uploadType')) return jsonResponse({ id: 'f1' });
        return jsonResponse({ files: [{ id: 'f1' }] });
      }),
    );
    await enableDriveSync({});

    const info = await getRemoteStatus();
    expect(info?.exportedAt).toBe('2026-12-24T12:00:00.000Z');
    expect(info?.itemCount).toBe(3);
  });

  test('SYN-R08: status expõe lastLocalWriteAt da config carregada', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('uploadType')) return jsonResponse({ id: 'f1' });
        return jsonResponse({ files: [{ id: 'f1' }] });
      }),
    );
    await enableDriveSync({});
    markLocalWrite('2026-12-24T09:30:00.000Z');

    expect(getDriveSyncStatus().lastLocalWriteAt).toBe(
      '2026-12-24T09:30:00.000Z',
    );
  });

  test('SYN-R09: pushNow envia o estado local imediatamente, sem debounce', async () => {
    const uploads: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('uploadType')) {
          uploads.push(url);
          return jsonResponse({ id: 'f1' });
        }
        return jsonResponse({ files: [{ id: 'f1' }] });
      }),
    );
    await enableDriveSync({});
    uploads.length = 0;

    await pushNow({ records: { w1: {} } });

    expect(uploads.length, 'upload imediato sem esperar o debounce').toBe(1);
  });

  test('SYN-R05: desativar limpa a config do dispositivo sem chamar o Drive', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ files: [{ id: 'f1' }] }));
    vi.stubGlobal('fetch', fetchMock);
    await enableDriveSync({});
    fetchMock.mockClear();

    disableDriveSync();

    expect(isDriveSyncEnabled()).toBe(false);
    expect(getDriveSyncStatus().lastSyncAt).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
