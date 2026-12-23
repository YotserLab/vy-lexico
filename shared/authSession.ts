/**
 * Sessão de login Google compartilhada entre a Cloudflare Pages Function
 * (produção) e o servidor Express local (desenvolvimento).
 *
 * AUT-R02: o ID token do Google é validado pelo endpoint tokeninfo
 * (assinatura + aud + iss + exp) — verificação externa só acontece no login.
 * AUT-R03: a sessão é um cookie vy_session HttpOnly/SameSite=Lax/Secure com
 * payload JSON assinado por HMAC-SHA256 (SESSION_SECRET), válido por 30 dias,
 * verificado localmente sem storage.
 */

export const SESSION_COOKIE_NAME = 'vy_session';
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 dias

const GOOGLE_TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo?id_token=';
const GOOGLE_ISSUERS = new Set([
  'accounts.google.com',
  'https://accounts.google.com',
]);

export interface GoogleIdentity {
  readonly sub: string;
  readonly email: string;
  readonly name: string;
}

export interface SessionPayload {
  readonly sub: string;
  readonly email: string;
  readonly name: string;
  readonly iat: number;
  readonly exp: number;
}

export interface AuthBackendEnv {
  readonly GOOGLE_CLIENT_ID?: string;
  readonly SESSION_SECRET?: string;
  readonly AUTH_DISABLED?: string;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 =
    value.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const hmacKeyCache = new Map<string, Promise<CryptoKey>>();

function hmacKey(secret: string): Promise<CryptoKey> {
  let cached = hmacKeyCache.get(secret);
  if (!cached) {
    cached = crypto.subtle.importKey(
      'raw',
      textEncoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign', 'verify'],
    );
    hmacKeyCache.set(secret, cached);
  }
  return cached;
}

export async function signSessionPayload(
  payload: SessionPayload,
  secret: string,
): Promise<string> {
  const body = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const key = await hmacKey(secret);
  const signature = await crypto.subtle.sign('HMAC', key, textEncoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifySessionPayload(
  token: string,
  secret: string,
  nowMs: number = Date.now(),
): Promise<SessionPayload | null> {
  const separator = token.lastIndexOf('.');
  if (separator <= 0) return null;
  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);

  try {
    const key = await hmacKey(secret);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(signature),
      textEncoder.encode(body),
    );
    if (!valid) return null;

    const payload = JSON.parse(
      textDecoder.decode(fromBase64Url(body)),
    ) as SessionPayload;
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.exp !== 'number'
    ) {
      return null;
    }
    if (payload.exp * 1000 <= nowMs) return null;
    return payload;
  } catch {
    return null;
  }
}

// AUT-R03: cookie de sessão assinado por 30 dias
export async function buildSessionCookie(
  identity: GoogleIdentity,
  secret: string,
  nowMs: number = Date.now(),
): Promise<string> {
  const payload: SessionPayload = {
    sub: identity.sub,
    email: identity.email,
    name: identity.name,
    iat: Math.floor(nowMs / 1000),
    exp: Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS,
  };
  const token = await signSessionPayload(payload, secret);
  return `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`;
}

// AUT-R04: logout expira o cookie imediatamente
export function buildExpiredSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function extractSessionToken(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE_NAME) {
      const value = rest.join('=');
      return value || null;
    }
  }
  return null;
}

export async function readSessionFromCookies(
  cookieHeader: string | null,
  secret: string,
): Promise<SessionPayload | null> {
  const token = extractSessionToken(cookieHeader);
  if (!token) return null;
  return verifySessionPayload(token, secret);
}

// AUT-R08: bypass explícito apenas para desenvolvimento
export function isAuthDisabled(env: AuthBackendEnv): boolean {
  return env.AUTH_DISABLED === '1' || env.AUTH_DISABLED === 'true';
}

// AUT-R09: backend sem credenciais falha fechado
export function isAuthConfigured(env: AuthBackendEnv): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.SESSION_SECRET);
}

// AUT-R02: validação do ID token Google via endpoint tokeninfo
export async function verifyGoogleIdToken(
  idToken: string,
  clientId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GoogleIdentity | null> {
  if (!idToken || !clientId) return null;
  try {
    const response = await fetchImpl(
      `${GOOGLE_TOKENINFO_URL}${encodeURIComponent(idToken)}`,
    );
    if (!response.ok) return null;
    const info = (await response.json()) as Record<string, unknown>;

    if (info.aud !== clientId) return null;
    if (typeof info.iss !== 'string' || !GOOGLE_ISSUERS.has(info.iss)) {
      return null;
    }
    const expSeconds = Number(info.exp);
    if (!Number.isFinite(expSeconds) || expSeconds * 1000 <= Date.now()) {
      return null;
    }
    if (typeof info.sub !== 'string' || !info.sub) return null;

    return {
      sub: info.sub,
      email: typeof info.email === 'string' ? info.email : '',
      name: typeof info.name === 'string' ? info.name : '',
    };
  } catch {
    return null;
  }
}
