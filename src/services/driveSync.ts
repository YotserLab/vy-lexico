/**
 * Sincronização do progresso com Google Drive — SYN-R01..SYN-R06.
 *
 * Um arquivo JSON único vive na pasta oculta appDataFolder do Drive do
 * usuário. O escopo drive.appdata é pedido por consentimento incremental
 * (token client GIS) só quando o estudante ativa a sync — o login base de
 * ID token (authService) continua sem escopos extras.
 *
 * Resolução de conflito: last-write-wins por timestamp — o remoto traz
 * `exportedAt` no payload e o local registra `lastLocalWriteAt` em cada
 * save; remoto mais novo substitui o local, mais antigo nunca sobrescreve.
 */

import { ensureGoogleScriptLoaded, isAuthenticated } from './authService';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const FILE_NAME = 'vy-lexico-progress.json';
const CONFIG_KEY = 'vy-drive-sync';
const PUSH_DEBOUNCE_MS = 5000;

// SYN-R01/R05: config por dispositivo — ativar no celular não ativa no PC
export interface DriveSyncConfig {
  readonly enabled: boolean;
  readonly fileId: string | null;
  readonly lastSyncAt: string | null;
  readonly lastLocalWriteAt: string | null;
  readonly lastError: string | null;
  readonly primary: boolean;
}

export interface DriveSyncStatus {
  readonly enabled: boolean;
  readonly syncing: boolean;
  readonly lastSyncAt: string | null;
  readonly lastError: string | null;
  readonly primary: boolean;
  readonly lastLocalWriteAt: string | null;
}

// SYN-R08: leitura do que está gravado na cópia remota do Drive
export interface RemoteFileInfo {
  readonly exportedAt: string;
  readonly itemCount: number | null;
}

export interface RemoteSnapshotPayload {
  readonly exportedAt: string;
  readonly snapshot: unknown;
}

interface TokenResponse {
  readonly access_token?: string;
  readonly expires_in?: number;
  readonly error?: string;
}

interface TokenClient {
  requestAccessToken(options?: { prompt?: string }): void;
}

interface GoogleOauth2 {
  initTokenClient(config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }): TokenClient;
}

interface DriveFileMeta {
  readonly id: string;
  readonly name: string;
  readonly modifiedTime?: string;
}

const EMPTY_CONFIG: DriveSyncConfig = {
  enabled: false,
  fileId: null,
  lastSyncAt: null,
  lastLocalWriteAt: null,
  lastError: null,
  primary: false,
};

// referência estável para useSyncExternalStore — só muda quando o estado muda
const ANONYMOUS_STATUS: DriveSyncStatus = {
  enabled: false,
  syncing: false,
  lastSyncAt: null,
  lastError: null,
  primary: false,
  lastLocalWriteAt: null,
};

let config: DriveSyncConfig = loadConfig();
let syncing = false;
let cachedToken: { token: string; expiresAt: number } | null = null;
// SYN-R04: o token client do GIS abre uma janela do accounts.google.com até
// no pedido silencioso — sem token nesta sessão, caminhos automáticos nem
// tentam (evita o popup de login a cada reload do PWA)
let hadTokenThisSession = false;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPayload: RemoteSnapshotPayload | null = null;
const listeners = new Set<() => void>();

function loadConfig(): DriveSyncConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return EMPTY_CONFIG;
    const parsed = JSON.parse(raw) as Partial<DriveSyncConfig>;
    return { ...EMPTY_CONFIG, ...parsed };
  } catch {
    return EMPTY_CONFIG;
  }
}

function saveConfig(next: Partial<DriveSyncConfig>): void {
  config = { ...config, ...next };
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    // storage cheio/bloqueado: sync continua só em memória nesta sessão
  }
  refreshStatus();
  notify();
}

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribeDriveSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let status: DriveSyncStatus = ANONYMOUS_STATUS;

function refreshStatus(): void {
  status = {
    enabled: config.enabled,
    syncing,
    lastSyncAt: config.lastSyncAt,
    lastError: config.lastError,
    primary: config.primary,
    lastLocalWriteAt: config.lastLocalWriteAt,
  };
}

export function getDriveSyncStatus(): DriveSyncStatus {
  return status;
}

export function getServerDriveSyncStatus(): DriveSyncStatus {
  return ANONYMOUS_STATUS;
}

// status reflete a config carregada do storage desde a primeira leitura
refreshStatus();

export function isDriveSyncEnabled(): boolean {
  return config.enabled;
}

// SYN-R05/R07: marca o dispositivo como principal — vale só neste device
export function setPrimaryDevice(primary: boolean): void {
  saveConfig({ primary });
}

// SYN-R03: carimbo da última gravação local, comparado com o exportedAt remoto
export function markLocalWrite(atIso = new Date().toISOString()): void {
  saveConfig({ lastLocalWriteAt: atIso });
}

function getClientId(): string {
  const id = import.meta.env?.VITE_GOOGLE_CLIENT_ID;
  if (!id) throw new Error('Login Google indisponível neste build.');
  return id;
}

// SYN-R04: consentimento na primeira vez (prompt visível); renovação silenciosa depois
async function requestToken(prompt: '' | 'consent'): Promise<string> {
  await ensureGoogleScriptLoaded();
  const clientId = getClientId();
  return new Promise((resolve, reject) => {
    const oauth2 = (
      globalThis as unknown as {
        google?: { accounts?: { oauth2?: GoogleOauth2 } };
      }
    ).google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google Identity Services não carregado.'));
      return;
    }
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error ?? 'Sem token do Google.'));
          return;
        }
        const ttl = Math.max(60, (response.expires_in ?? 3600) - 60) * 1000;
        cachedToken = {
          token: response.access_token,
          expiresAt: Date.now() + ttl,
        };
        hadTokenThisSession = true;
        resolve(response.access_token);
      },
      error_callback: (error) => {
        reject(
          new Error(error.message ?? error.type ?? 'Consentimento Google falhou.'),
        );
      },
    });
    client.requestAccessToken({ prompt });
  });
}

// SYN-R04: consentimento visível só em ação explícita do estudante —
// caminhos automáticos (pull no init, push debounced, status) são silent-only
async function getAccessToken(interactive: boolean): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.token;
  }
  if (!interactive && !hadTokenThisSession) {
    throw new Error(
      'Drive precisa de reautorização — toque em Sincronizar agora.',
    );
  }
  try {
    return await requestToken('');
  } catch (error) {
    if (!interactive) throw error;
    // consentimento ainda não dado (ativação/sync manual) → prompt visível
    return requestToken('consent');
  }
}

async function driveFetch(
  path: string,
  init: RequestInit = {},
  interactive = false,
): Promise<Response> {
  const token = await getAccessToken(interactive);
  const response = await fetch(path, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init.headers },
  });
  if (!response.ok) {
    throw new Error(`Drive respondeu ${response.status}`);
  }
  return response;
}

async function findFile(interactive = false): Promise<DriveFileMeta | null> {
  const query = encodeURIComponent(
    `name='${FILE_NAME}' and trashed=false`,
  );
  const response = await driveFetch(
    `${DRIVE_FILES_URL}?spaces=appDataFolder&fields=files(id,name,modifiedTime)&q=${query}`,
    {},
    interactive,
  );
  const data = (await response.json()) as { files?: DriveFileMeta[] };
  return data.files?.[0] ?? null;
}

async function createFile(
  payload: RemoteSnapshotPayload,
  interactive = false,
): Promise<string> {
  const boundary = 'vy_sync_boundary';
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify({ name: FILE_NAME, parents: ['appDataFolder'] }),
    `--${boundary}`,
    'Content-Type: application/json',
    '',
    JSON.stringify(payload),
    `--${boundary}--`,
  ].join('\r\n');
  const response = await driveFetch(
    `${DRIVE_UPLOAD_URL}?uploadType=multipart`,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    },
    interactive,
  );
  const data = (await response.json()) as { id?: string };
  if (!data.id) throw new Error('Drive não devolveu o id do arquivo.');
  return data.id;
}

async function updateFile(
  fileId: string,
  payload: RemoteSnapshotPayload,
  interactive = false,
): Promise<void> {
  await driveFetch(
    `${DRIVE_UPLOAD_URL}/${fileId}?uploadType=media`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    interactive,
  );
}

// SYN-R02: upload do snapshot exportado; falha de rede não bloqueia o save local
async function upload(
  payload: RemoteSnapshotPayload,
  interactive = false,
): Promise<void> {
  if (syncing) return;
  syncing = true;
  refreshStatus();
  notify();
  try {
    const fileId = config.fileId ?? (await createFile(payload, interactive));
    if (!config.fileId) saveConfig({ fileId });
    else await updateFile(fileId, payload, interactive);
    saveConfig({ lastSyncAt: payload.exportedAt, lastError: null });
  } catch (error) {
    saveConfig({
      lastError: error instanceof Error ? error.message : 'Falha ao sincronizar.',
    });
  } finally {
    syncing = false;
    refreshStatus();
    notify();
  }
}

// SYN-R02: debounce agrupa saves em sequência num upload só
export function pushSnapshot(snapshot: unknown): void {
  if (!config.enabled) return;
  pendingPayload = {
    exportedAt: new Date().toISOString(),
    snapshot,
  };
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    const payload = pendingPayload;
    pendingPayload = null;
    if (payload) void upload(payload);
  }, PUSH_DEBOUNCE_MS);
}

// SYN-R03: remoto mais novo que o local → devolve o snapshot para o merge (SYN-R10)
export async function pullIfNewer(interactive = false): Promise<unknown | null> {
  if (!config.enabled) return null;
  try {
    const fileId =
      config.fileId ?? (await findFile(interactive))?.id ?? null;
    if (!fileId) return null;
    if (!config.fileId) saveConfig({ fileId });
    const response = await driveFetch(
      `${DRIVE_FILES_URL}/${fileId}?alt=media`,
      {},
      interactive,
    );
    const payload = (await response.json()) as RemoteSnapshotPayload;
    const remoteAt = Date.parse(payload.exportedAt ?? '');
    const localAt = Date.parse(config.lastLocalWriteAt ?? '');
    if (!Number.isFinite(remoteAt)) return null;
    if (Number.isFinite(localAt) && remoteAt <= localAt) return null;
    saveConfig({ lastSyncAt: payload.exportedAt, lastError: null });
    return payload.snapshot;
  } catch (error) {
    saveConfig({
      lastError: error instanceof Error ? error.message : 'Falha ao baixar.',
    });
    return null;
  }
}

// SYN-R08: lê a cópia remota para exibir no painel por dispositivo (sem importar)
export async function getRemoteStatus(): Promise<RemoteFileInfo | null> {
  if (!config.enabled) return null;
  try {
    const fileId = config.fileId ?? (await findFile())?.id ?? null;
    if (!fileId) return null;
    if (!config.fileId) saveConfig({ fileId });
    const response = await driveFetch(`${DRIVE_FILES_URL}/${fileId}?alt=media`);
    const payload = (await response.json()) as RemoteSnapshotPayload;
    const records = (
      payload.snapshot as { records?: Record<string, unknown> } | undefined
    )?.records;
    return {
      exportedAt: payload.exportedAt,
      itemCount: records ? Object.keys(records).length : null,
    };
  } catch (error) {
    saveConfig({
      lastError:
        error instanceof Error ? error.message : 'Falha ao ler o Drive.',
    });
    return null;
  }
}

// SYN-R09: envio imediato fora do debounce, disparado pela sync manual
export async function pushNow(
  snapshot: unknown,
  interactive = false,
): Promise<void> {
  if (!config.enabled) return;
  await upload(
    {
      exportedAt: new Date().toISOString(),
      snapshot,
    },
    interactive,
  );
}

// SYN-R01: ativação exige sessão Google e consentimento incremental
export async function enableDriveSync(snapshot: unknown): Promise<void> {
  if (!isAuthenticated()) {
    throw new Error('Entre com Google para sincronizar.');
  }
  try {
    await getAccessToken(true);
    const existing = config.fileId ?? (await findFile(true))?.id ?? null;
    saveConfig({ enabled: true, fileId: existing, lastError: null });
    if (!existing) {
      pendingPayload = {
        exportedAt: new Date().toISOString(),
        snapshot,
      };
      const payload = pendingPayload;
      pendingPayload = null;
      await upload(payload, true);
    }
  } catch (error) {
    saveConfig({
      lastError: error instanceof Error ? error.message : 'Falha ao ativar.',
    });
    throw error;
  }
}

// SYN-R05: desativa por dispositivo sem apagar o arquivo remoto
export function disableDriveSync(): void {
  if (pushTimer) {
    clearTimeout(pushTimer);
    pushTimer = null;
  }
  pendingPayload = null;
  saveConfig({ ...EMPTY_CONFIG });
}

// test-only: reseta estado em memória e storage
export function __resetDriveSyncForTests(): void {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  pendingPayload = null;
  cachedToken = null;
  hadTokenThisSession = false;
  syncing = false;
  config = { ...EMPTY_CONFIG };
  status = ANONYMOUS_STATUS;
  try {
    localStorage.removeItem(CONFIG_KEY);
  } catch {
    // ignore
  }
}
