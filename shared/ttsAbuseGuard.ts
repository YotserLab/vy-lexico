/**
 * Proteção anti-abuso do endpoint /api/tts, compartilhada entre a Cloudflare
 * Pages Function (produção) e o servidor Express local (desenvolvimento).
 *
 * Camadas:
 *   1) AUD-R14: bloqueio de origem externa via fetch metadata
 *      (Sec-Fetch-Site / Origin / Referer).
 *   2) AUD-R15: rate limit por IP em janela deslizante na memória do isolate —
 *      cota total de requisições e cota menor de sínteses novas (cache miss),
 *      com teto global de sínteses por isolate contra abuso distribuído.
 */

// AUD-R14: hosts próprios que podem embutir/chamar o endpoint
const ALLOWED_HOST_SUFFIXES = ['vy-lexico.pages.dev', 'vy-lexico.yotserlab.com'];
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export interface TtsAbuseLimits {
  /** Cota total de requisições por IP por minuto (padrão 120). */
  readonly requestsPerMinute: number;
  /** Cota de sínteses novas (cache miss) por IP por minuto (padrão 30). */
  readonly synthesesPerMinute: number;
  /** Teto global de sínteses por minuto por isolate (padrão 240). */
  readonly globalSynthesesPerMinute: number;
}

export const DEFAULT_TTS_ABUSE_LIMITS: TtsAbuseLimits = {
  requestsPerMinute: 120,
  synthesesPerMinute: 30,
  globalSynthesesPerMinute: 240,
};

// AUD-R15: limites configuráveis por variáveis de ambiente
export function resolveTtsAbuseLimits(
  env: Record<string, string | undefined>,
): TtsAbuseLimits {
  const positiveInt = (value: string | undefined, fallback: number): number => {
    const parsed = Number.parseInt(value ?? '', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  };
  return {
    requestsPerMinute: positiveInt(
      env.TTS_RATE_LIMIT_MAX,
      DEFAULT_TTS_ABUSE_LIMITS.requestsPerMinute,
    ),
    synthesesPerMinute: positiveInt(
      env.TTS_MISS_LIMIT_MAX,
      DEFAULT_TTS_ABUSE_LIMITS.synthesesPerMinute,
    ),
    globalSynthesesPerMinute: positiveInt(
      env.TTS_MISS_GLOBAL_MAX,
      DEFAULT_TTS_ABUSE_LIMITS.globalSynthesesPerMinute,
    ),
  };
}

function hostnameFromUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isAllowedRequestHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (LOCAL_HOSTNAMES.has(host)) return true;
  return ALLOWED_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
}

export interface FetchMetadataHeaders {
  readonly secFetchSite?: string | null;
  readonly origin?: string | null;
  readonly referer?: string | null;
}

// AUD-R14: cross-site explícito ou Origin/Referer estrangeiro são bloqueados;
// requisições sem fetch metadata passam (rate limit segue valendo para elas)
export function isCrossOriginRequest(headers: FetchMetadataHeaders): boolean {
  const site = headers.secFetchSite?.trim().toLowerCase();
  if (site === 'cross-site') return true;
  if (site === 'same-origin' || site === 'same-site' || site === 'none') {
    return false;
  }

  const originHost = hostnameFromUrl(headers.origin);
  if (originHost) return !isAllowedRequestHost(originHost);

  const refererHost = hostnameFromUrl(headers.referer);
  if (refererHost) return !isAllowedRequestHost(refererHost);

  return false;
}

// AUD-R15: IP do cliente vem de CF-Connecting-IP, com fallback em X-Forwarded-For
export function extractClientIp(headers: {
  cfConnectingIp?: string | null;
  xForwardedFor?: string | null;
  remoteAddress?: string | null;
}): string {
  const cfIp = headers.cfConnectingIp?.trim();
  if (cfIp) return cfIp;
  const forwarded = headers.xForwardedFor?.split(',')[0]?.trim();
  if (forwarded) return forwarded;
  const remote = headers.remoteAddress?.trim();
  if (remote) return remote;
  return 'unknown';
}

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}

export interface SlidingWindowLimiter {
  hit(key: string): RateLimitResult;
  size(): number;
}

const MAX_LIMITER_KEYS = 5000;

export function createSlidingWindowLimiter(options: {
  windowMs: number;
  max: number;
  now?: () => number;
  maxKeys?: number;
}): SlidingWindowLimiter {
  const { windowMs, max } = options;
  const now = options.now ?? (() => Date.now());
  const maxKeys = options.maxKeys ?? MAX_LIMITER_KEYS;
  const buckets = new Map<string, number[]>();

  const evictIfNeeded = (cutoff: number): void => {
    if (buckets.size < maxKeys) return;
    for (const [key, timestamps] of buckets) {
      const alive = timestamps.filter((t) => t > cutoff);
      if (alive.length === 0) buckets.delete(key);
      else buckets.set(key, alive);
    }
    while (buckets.size >= maxKeys) {
      const oldest = buckets.keys().next().value;
      if (oldest === undefined) break;
      buckets.delete(oldest);
    }
  };

  return {
    hit(key: string): RateLimitResult {
      const timestamp = now();
      const cutoff = timestamp - windowMs;
      const existing = buckets.get(key);
      const timestamps = existing
        ? existing.filter((t) => t > cutoff)
        : [];
      if (!existing) evictIfNeeded(cutoff);
      buckets.set(key, timestamps);

      if (timestamps.length >= max) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((timestamps[0] + windowMs - timestamp) / 1000),
        );
        return { allowed: false, retryAfterSeconds };
      }
      timestamps.push(timestamp);
      return { allowed: true, retryAfterSeconds: 0 };
    },
    size: () => buckets.size,
  };
}

export interface TtsAbuseGuard {
  /** Cota total de requisições por IP; chamar em toda requisição. */
  checkRequest(ip: string): RateLimitResult;
  /** Cota de sínteses novas por IP + teto global; chamar só em cache miss. */
  checkSynthesis(ip: string): RateLimitResult;
}

// AUD-R15: janela deslizante por IP na memória do isolate
export function createTtsAbuseGuard(
  limits: TtsAbuseLimits = DEFAULT_TTS_ABUSE_LIMITS,
  now: () => number = () => Date.now(),
): TtsAbuseGuard {
  const windowMs = 60_000;
  const requestLimiter = createSlidingWindowLimiter({
    windowMs,
    max: limits.requestsPerMinute,
    now,
  });
  const synthesisLimiter = createSlidingWindowLimiter({
    windowMs,
    max: limits.synthesesPerMinute,
    now,
  });
  const globalSynthesisLimiter = createSlidingWindowLimiter({
    windowMs,
    max: limits.globalSynthesesPerMinute,
    now,
  });

  return {
    checkRequest: (ip) => requestLimiter.hit(ip),
    checkSynthesis: (ip) => {
      const perIp = synthesisLimiter.hit(ip);
      if (!perIp.allowed) return perIp;
      const global = globalSynthesisLimiter.hit('__global__');
      return global.allowed ? perIp : global;
    },
  };
}
