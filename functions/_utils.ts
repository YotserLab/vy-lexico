import {
  createTtsAbuseGuard,
  extractClientIp,
  isCrossOriginRequest,
  resolveTtsAbuseLimits,
} from '../shared/ttsAbuseGuard';
import type { TtsAbuseGuard } from '../shared/ttsAbuseGuard';
import {
  isAuthConfigured,
  isAuthDisabled,
  readSessionFromCookies,
} from '../shared/authSession';
import type { SessionPayload } from '../shared/authSession';

export interface CloudflareR2Object {
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface CloudflareR2Bucket {
  get(key: string): Promise<CloudflareR2Object | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } },
  ): Promise<void>;
}

export interface PagesFunctionEnv {
  readonly TTS_AUDIO_CACHE?: CloudflareR2Bucket;
  readonly TTS_RATE_LIMIT_MAX?: string;
  readonly TTS_MISS_LIMIT_MAX?: string;
  readonly TTS_MISS_GLOBAL_MAX?: string;
  readonly GOOGLE_CLIENT_ID?: string;
  readonly SESSION_SECRET?: string;
  readonly AUTH_DISABLED?: string;
}

export interface PagesFunctionContext {
  readonly request: Request;
  readonly env: PagesFunctionEnv;
  waitUntil(promise: Promise<unknown>): void;
}

export function jsonError(
  status: number,
  code: string,
  message: string,
): Response {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function jsonOk(body: unknown, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

export function rateLimitedResponse(retryAfterSeconds: number): Response {
  const response = jsonError(
    429,
    'RATE_LIMITED',
    'Muitas requisições. Tente novamente em instantes.',
  );
  response.headers.set('Retry-After', String(retryAfterSeconds));
  return response;
}

// AUD-R15: o guard vive na memória do isolate (best-effort por PoP)
let isolateGuard: { key: string; guard: TtsAbuseGuard } | null = null;

function getAbuseGuard(env: PagesFunctionEnv): TtsAbuseGuard {
  const limits = resolveTtsAbuseLimits(env as Record<string, string | undefined>);
  const key = JSON.stringify(limits);
  if (!isolateGuard || isolateGuard.key !== key) {
    isolateGuard = { key, guard: createTtsAbuseGuard(limits) };
  }
  return isolateGuard.guard;
}

export interface AbusePreCheck {
  readonly response?: Response;
  readonly guard: TtsAbuseGuard;
  readonly ip: string;
}

// AUD-R14/R15: origem externa -> 403; acima da cota total -> 429
export function enforceAbuseProtection(
  context: PagesFunctionContext,
): AbusePreCheck {
  const headers = context.request.headers;
  if (
    isCrossOriginRequest({
      secFetchSite: headers.get('sec-fetch-site'),
      origin: headers.get('origin'),
      referer: headers.get('referer'),
    })
  ) {
    return {
      response: jsonError(
        403,
        'FORBIDDEN_ORIGIN',
        'Origem não autorizada para este endpoint.',
      ),
      guard: getAbuseGuard(context.env),
      ip: 'blocked',
    };
  }

  const guard = getAbuseGuard(context.env);
  const ip = extractClientIp({
    cfConnectingIp: headers.get('cf-connecting-ip'),
    xForwardedFor: headers.get('x-forwarded-for'),
  });
  const check = guard.checkRequest(ip);
  if (!check.allowed) {
    return {
      response: rateLimitedResponse(check.retryAfterSeconds),
      guard,
      ip,
    };
  }
  return { guard, ip };
}

// AUT-R05/AUT-R08/AUT-R09: sessão obrigatória; bypass dev; falha fechada sem config
export async function sessionGateResponse(
  context: PagesFunctionContext,
): Promise<Response | null> {
  const env = context.env;
  if (isAuthDisabled(env)) return null;
  if (!isAuthConfigured(env)) {
    return jsonError(
      401,
      'AUTH_REQUIRED',
      'Autenticação não configurada no servidor.',
    );
  }
  const session = await readSessionFromCookies(
    context.request.headers.get('cookie'),
    env.SESSION_SECRET as string,
  );
  if (!session) {
    return jsonError(
      401,
      'AUTH_REQUIRED',
      'Faça login para usar a voz neural.',
    );
  }
  return null;
}

export async function readSession(
  context: PagesFunctionContext,
): Promise<SessionPayload | null> {
  if (!context.env.SESSION_SECRET) return null;
  return readSessionFromCookies(
    context.request.headers.get('cookie'),
    context.env.SESSION_SECRET,
  );
}
