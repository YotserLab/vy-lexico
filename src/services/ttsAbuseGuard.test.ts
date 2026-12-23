import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  createSlidingWindowLimiter,
  createTtsAbuseGuard,
  extractClientIp,
  isAllowedRequestHost,
  isCrossOriginRequest,
  resolveTtsAbuseLimits,
} from '../../shared/ttsAbuseGuard';

test('AUD-R14: Sec-Fetch-Site cross-site é bloqueado; same-origin, same-site e none passam', () => {
  assert.equal(isCrossOriginRequest({ secFetchSite: 'cross-site' }), true);
  assert.equal(isCrossOriginRequest({ secFetchSite: 'same-origin' }), false);
  assert.equal(isCrossOriginRequest({ secFetchSite: 'same-site' }), false);
  assert.equal(isCrossOriginRequest({ secFetchSite: 'none' }), false);
});

test('AUD-R14: Origin/Referer de host externo são bloqueados; hosts permitidos passam', () => {
  assert.equal(
    isCrossOriginRequest({ origin: 'https://evil.example.com' }),
    true,
  );
  assert.equal(
    isCrossOriginRequest({ referer: 'https://evil.example.com/page' }),
    true,
  );
  assert.equal(
    isCrossOriginRequest({ origin: 'https://vy-lexico.pages.dev' }),
    false,
  );
  assert.equal(
    isCrossOriginRequest({
      origin: 'https://ee52ec67.vy-lexico.pages.dev',
    }),
    false,
    'preview deployments *.vy-lexico.pages.dev são permitidos',
  );
  assert.equal(
    isCrossOriginRequest({ origin: 'https://vy-lexico.yotserlab.com' }),
    false,
  );
  assert.equal(
    isCrossOriginRequest({ origin: 'http://localhost:3000' }),
    false,
  );
  assert.equal(
    isCrossOriginRequest({ origin: 'http://127.0.0.1:5173' }),
    false,
  );
});

test('AUD-R14: requisição sem nenhum header de fetch metadata passa para o rate limit', () => {
  assert.equal(isCrossOriginRequest({}), false);
  assert.equal(
    isCrossOriginRequest({
      secFetchSite: null,
      origin: null,
      referer: null,
    }),
    false,
  );
  assert.equal(
    isCrossOriginRequest({ origin: 'not-a-url' }),
    false,
    'Origin inválida não bloqueia; segue para o rate limit',
  );
});

test('AUD-R14: isAllowedRequestHost aceita apenas suffixes próprios e localhost', () => {
  assert.equal(isAllowedRequestHost('vy-lexico.pages.dev'), true);
  assert.equal(isAllowedRequestHost('abc.vy-lexico.pages.dev'), true);
  assert.equal(isAllowedRequestHost('vy-lexico.yotserlab.com'), true);
  assert.equal(isAllowedRequestHost('localhost'), true);
  assert.equal(isAllowedRequestHost('fake-vy-lexico.pages.dev'), false);
  assert.equal(isAllowedRequestHost('vy-lexico.pages.dev.evil.com'), false);
});

test('AUD-R15: extractClientIp prioriza CF-Connecting-IP, depois X-Forwarded-For e fallback unknown', () => {
  assert.equal(
    extractClientIp({ cfConnectingIp: '1.2.3.4', xForwardedFor: '9.9.9.9' }),
    '1.2.3.4',
  );
  assert.equal(
    extractClientIp({ xForwardedFor: '9.9.9.9, 8.8.8.8' }),
    '9.9.9.9',
  );
  assert.equal(extractClientIp({ remoteAddress: '::ffff:10.0.0.1' }), '::ffff:10.0.0.1');
  assert.equal(extractClientIp({}), 'unknown');
});

test('AUD-R15: janela deslizante permite até max requisições e responde Retry-After', () => {
  let now = 1_000_000;
  const limiter = createSlidingWindowLimiter({
    windowMs: 60_000,
    max: 3,
    now: () => now,
  });

  assert.deepEqual(limiter.hit('ip-a'), { allowed: true, retryAfterSeconds: 0 });
  assert.equal(limiter.hit('ip-a').allowed, true);
  assert.equal(limiter.hit('ip-a').allowed, true);

  const denied = limiter.hit('ip-a');
  assert.equal(denied.allowed, false);
  assert.equal(denied.retryAfterSeconds, 60);

  now += 30_000;
  const stillDenied = limiter.hit('ip-a');
  assert.equal(stillDenied.allowed, false);
  assert.equal(stillDenied.retryAfterSeconds, 30);

  assert.equal(limiter.hit('ip-b').allowed, true, 'outra chave não é afetada');

  now += 31_000;
  assert.equal(limiter.hit('ip-a').allowed, true, 'janela deslizou e liberou');
});

test('AUD-R15: guard separa cota de requisições da cota de síntese por IP', () => {
  const guard = createTtsAbuseGuard({
    requestsPerMinute: 5,
    synthesesPerMinute: 2,
    globalSynthesesPerMinute: 100,
  });

  assert.equal(guard.checkRequest('ip-x').allowed, true);
  assert.equal(guard.checkRequest('ip-x').allowed, true);
  assert.equal(guard.checkSynthesis('ip-x').allowed, true);
  assert.equal(guard.checkSynthesis('ip-x').allowed, true);
  assert.equal(
    guard.checkSynthesis('ip-x').allowed,
    false,
    'cota de síntese estoura antes da cota total de requisições',
  );
  assert.equal(
    guard.checkRequest('ip-x').allowed,
    true,
    'requisição comum (cache hit) ainda passa',
  );
});

test('AUD-R15: teto global de sínteses bloqueia mesmo com IPs diferentes', () => {
  const guard = createTtsAbuseGuard({
    requestsPerMinute: 100,
    synthesesPerMinute: 10,
    globalSynthesesPerMinute: 3,
  });

  assert.equal(guard.checkSynthesis('ip-1').allowed, true);
  assert.equal(guard.checkSynthesis('ip-2').allowed, true);
  assert.equal(guard.checkSynthesis('ip-3').allowed, true);
  const denied = guard.checkSynthesis('ip-4');
  assert.equal(denied.allowed, false, 'teto global do isolate protege contra abuso distribuído');
  assert.ok(denied.retryAfterSeconds >= 1);
});

test('AUD-R15: limites são configuráveis por variáveis de ambiente com defaults seguros', () => {
  const defaults = resolveTtsAbuseLimits({});
  assert.deepEqual(defaults, {
    requestsPerMinute: 120,
    synthesesPerMinute: 30,
    globalSynthesesPerMinute: 240,
  });

  const custom = resolveTtsAbuseLimits({
    TTS_RATE_LIMIT_MAX: '10',
    TTS_MISS_LIMIT_MAX: '3',
    TTS_MISS_GLOBAL_MAX: '50',
  });
  assert.deepEqual(custom, {
    requestsPerMinute: 10,
    synthesesPerMinute: 3,
    globalSynthesesPerMinute: 50,
  });

  const invalid = resolveTtsAbuseLimits({
    TTS_RATE_LIMIT_MAX: 'abc',
    TTS_MISS_LIMIT_MAX: '-5',
    TTS_MISS_GLOBAL_MAX: '0',
  });
  assert.deepEqual(invalid, defaults, 'valores inválidos caem nos defaults');
});
