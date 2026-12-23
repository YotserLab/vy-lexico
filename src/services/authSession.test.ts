import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  buildExpiredSessionCookie,
  buildSessionCookie,
  extractSessionToken,
  isAuthConfigured,
  isAuthDisabled,
  readSessionFromCookies,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionPayload,
  verifyGoogleIdToken,
  verifySessionPayload,
} from '../../shared/authSession';

const SECRET = 'test-secret-key';

const PAYLOAD = {
  sub: 'google-sub-123',
  email: 'aluno@example.com',
  name: 'Aluno Teste',
  iat: 1_700_000_000,
  exp: 1_700_000_000 + SESSION_TTL_SECONDS,
};

const NOW = new Date('2024-01-01T00:00:00Z').getTime();
const VALID_PAYLOAD = {
  ...PAYLOAD,
  iat: Math.floor(NOW / 1000),
  exp: Math.floor(NOW / 1000) + SESSION_TTL_SECONDS,
};

test('AUT-R03: payload assinado volta íntegro na verificação', async () => {
  const token = await signSessionPayload(VALID_PAYLOAD, SECRET);
  const verified = await verifySessionPayload(token, SECRET, NOW + 1000);
  assert.deepEqual(verified, VALID_PAYLOAD);
});

test('AUT-R03: cookie adulterado, secret errado e sessão expirada são rejeitados', async () => {
  const token = await signSessionPayload(VALID_PAYLOAD, SECRET);

  const tampered = token.slice(0, -4) + 'AAAA';
  assert.equal(await verifySessionPayload(tampered, SECRET, NOW), null);
  assert.equal(
    await verifySessionPayload(token, 'outro-secret', NOW),
    null,
  );
  assert.equal(
    await verifySessionPayload(
      token,
      SECRET,
      (VALID_PAYLOAD.exp + 1) * 1000,
    ),
    null,
    'sessão expirada é rejeitada',
  );
  assert.equal(await verifySessionPayload('lixo', SECRET, NOW), null);
});

test('AUT-R03/AUT-R04: cookie de sessão traz HttpOnly/Secure/SameSite e expiração zera Max-Age', async () => {
  const cookie = await buildSessionCookie(
    { sub: 's1', email: 'a@b.co', name: 'A' },
    SECRET,
    NOW,
  );
  assert.match(cookie, new RegExp(`^${SESSION_COOKIE_NAME}=[^;]+`));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, new RegExp(`Max-Age=${SESSION_TTL_SECONDS}`));

  const expired = buildExpiredSessionCookie();
  assert.match(expired, /Max-Age=0/);
});

test('AUT-R03: extractSessionToken lê vy_session do header Cookie', async () => {
  const cookie = await buildSessionCookie(
    { sub: 's1', email: 'a@b.co', name: 'A' },
    SECRET,
  );
  const token = cookie.split(';')[0].split('=').slice(1).join('=');
  assert.equal(
    extractSessionToken(`foo=bar; ${SESSION_COOKIE_NAME}=${token}; x=y`),
    token,
  );
  assert.equal(extractSessionToken('foo=bar'), null);
  assert.equal(extractSessionToken(null), null);

  const session = await readSessionFromCookies(
    `a=1; ${SESSION_COOKIE_NAME}=${token}`,
    SECRET,
  );
  assert.equal(session?.sub, 's1');
});

const tokeninfoResponse = (info: Record<string, unknown>, ok = true) =>
  ({
    ok,
    json: () => Promise.resolve(info),
  }) as unknown as Response;

test('AUT-R02: ID token válido vira identidade Google', async () => {
  const fetcher = () =>
    Promise.resolve(
      tokeninfoResponse({
        sub: 'g-1',
        email: 'pessoa@gmail.com',
        name: 'Pessoa',
        aud: 'my-client-id',
        iss: 'accounts.google.com',
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    );
  const identity = await verifyGoogleIdToken('tok', 'my-client-id', fetcher as never);
  assert.deepEqual(identity, {
    sub: 'g-1',
    email: 'pessoa@gmail.com',
    name: 'Pessoa',
  });
});

test('AUT-R02: aud divergente, iss inválido, exp vencido e erro HTTP são rejeitados', async () => {
  const base = {
    sub: 'g-1',
    email: 'p@gmail.com',
    name: 'P',
    aud: 'my-client-id',
    iss: 'accounts.google.com',
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  const withInfo = (info: Record<string, unknown>, ok = true) =>
    (() => Promise.resolve(tokeninfoResponse(info, ok))) as never;

  assert.equal(
    await verifyGoogleIdToken('tok', 'my-client-id', withInfo({ ...base, aud: 'outro' })),
    null,
    'aud errado',
  );
  assert.equal(
    await verifyGoogleIdToken('tok', 'my-client-id', withInfo({ ...base, iss: 'evil.com' })),
    null,
    'iss errado',
  );
  assert.equal(
    await verifyGoogleIdToken(
      'tok',
      'my-client-id',
      withInfo({ ...base, exp: Math.floor(Date.now() / 1000) - 10 }),
    ),
    null,
    'exp vencido',
  );
  assert.equal(
    await verifyGoogleIdToken('tok', 'my-client-id', withInfo(base, false)),
    null,
    'tokeninfo respondeu erro',
  );
  assert.equal(
    await verifyGoogleIdToken('', 'my-client-id', withInfo(base)),
    null,
    'token vazio nem chama o endpoint',
  );
});

test('AUT-R08/AUT-R09: flags de ambiente controlam bypass e configuração', () => {
  assert.equal(isAuthDisabled({ AUTH_DISABLED: '1' }), true);
  assert.equal(isAuthDisabled({ AUTH_DISABLED: 'true' }), true);
  assert.equal(isAuthDisabled({}), false);

  assert.equal(
    isAuthConfigured({ GOOGLE_CLIENT_ID: 'id', SESSION_SECRET: 's' }),
    true,
  );
  assert.equal(isAuthConfigured({ GOOGLE_CLIENT_ID: 'id' }), false);
  assert.equal(isAuthConfigured({ SESSION_SECRET: 's' }), false);
  assert.equal(isAuthConfigured({}), false);
});
