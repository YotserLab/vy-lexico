import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';
import {
  buildSpeechConfigMessage,
  buildSsmlMessage,
  buildSynthesisUrl,
  concatAudioChunks,
  EDGE_BASE_HEADERS,
  makeConnectionId,
  makeMuid,
  parseBinaryAudioFrame,
  parseTextHeaders,
  validateTtsRequest,
} from './shared/edgeTtsCore.ts';
import type { ValidatedTtsParams } from './shared/edgeTtsCore.ts';
import {
  createTtsAbuseGuard,
  extractClientIp,
  isCrossOriginRequest,
  resolveTtsAbuseLimits,
} from './shared/ttsAbuseGuard.ts';
import {
  buildExpiredSessionCookie,
  buildSessionCookie,
  isAuthConfigured,
  isAuthDisabled,
  readSessionFromCookies,
  verifyGoogleIdToken,
} from './shared/authSession.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');
const IS_PRODUCTION =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' &&
    fs.existsSync(path.join(DIST_DIR, 'index.html')));

/**
 * Cache LRU em memória para ambiente de desenvolvimento / servidor Node,
 * espelhando o comportamento do Edge Cache do Cloudflare Pages.
 */
// AUD-R06: cache LRU de 1000 entradas no servidor Node de desenvolvimento
const MAX_CACHE_ENTRIES = 1000;
const audioCache = new Map<string, Uint8Array>();

function getCachedAudio(key: string): Uint8Array | null {
  const hit = audioCache.get(key);
  if (!hit) return null;
  audioCache.delete(key);
  audioCache.set(key, hit);
  return hit;
}

function setCachedAudio(key: string, bytes: Uint8Array): void {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  } else if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) audioCache.delete(oldestKey);
  }
  audioCache.set(key, bytes);
}

// AUD-R15: rate limit por IP em memória, espelhando a Pages Function de produção
const ttsAbuseGuard = createTtsAbuseGuard(
  resolveTtsAbuseLimits(process.env as Record<string, string | undefined>),
);

function sendRateLimited(res: express.Response, retryAfterSeconds: number): void {
  res.setHeader('Retry-After', String(retryAfterSeconds));
  res.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message: 'Muitas requisições. Tente novamente em instantes.',
    },
  });
}

// AUD-R14/R15: origem externa -> 403; acima da cota total -> 429; retorna o IP liberado
function enforceTtsAbuseProtection(
  req: express.Request,
  res: express.Response,
): string | null {
  if (
    isCrossOriginRequest({
      secFetchSite: req.get('sec-fetch-site'),
      origin: req.get('origin'),
      referer: req.get('referer'),
    })
  ) {
    res.status(403).json({
      error: {
        code: 'FORBIDDEN_ORIGIN',
        message: 'Origem não autorizada para este endpoint.',
      },
    });
    return null;
  }

  const ip = extractClientIp({
    cfConnectingIp: req.get('cf-connecting-ip'),
    xForwardedFor: req.get('x-forwarded-for'),
    remoteAddress: req.ip,
  });
  const check = ttsAbuseGuard.checkRequest(ip);
  if (!check.allowed) {
    sendRateLimited(res, check.retryAfterSeconds);
    return null;
  }
  return ip;
}

// AUT-R05/AUT-R08/AUT-R09: sessão obrigatória; bypass dev; falha fechada sem config
async function enforceSessionGate(
  req: express.Request,
  res: express.Response,
): Promise<boolean> {
  if (isAuthDisabled(process.env)) return true;
  if (!isAuthConfigured(process.env)) {
    res.status(401).json({
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Autenticação não configurada no servidor.',
      },
    });
    return false;
  }
  const session = await readSessionFromCookies(
    req.get('cookie') ?? null,
    process.env.SESSION_SECRET as string,
  );
  if (!session) {
    res.status(401).json({
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Faça login para usar a voz neural.',
      },
    });
    return false;
  }
  return true;
}

function synthesizeEdgeAudioNode(
  params: ValidatedTtsParams,
): Promise<Uint8Array> {
  const connectionId = makeConnectionId();
  const requestId = makeConnectionId();
  const wssUrl = buildSynthesisUrl('wss', connectionId);

  return new Promise<Uint8Array>((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    let settled = false;

    const socket = new WebSocket(wssUrl, {
      headers: {
        ...EDGE_BASE_HEADERS,
        Pragma: 'no-cache',
        'Cache-Control': 'no-cache',
        Cookie: `muid=${makeMuid()};`,
      },
      handshakeTimeout: 12000,
    });

    const timeout = setTimeout(() => {
      finishError(new Error('Tempo esgotado na síntese Edge TTS.'));
    }, 15000);

    const finishError = (err: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      try {
        socket.close();
      } catch {
        // noop
      }
      reject(err instanceof Error ? err : new Error(String(err)));
    };

    const finishOk = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (chunks.length === 0) {
        reject(new Error('Nenhum áudio retornado pelo serviço Edge TTS.'));
        return;
      }
      resolve(concatAudioChunks(chunks));
    };

    socket.on('open', () => {
      try {
        socket.send(buildSpeechConfigMessage());
        socket.send(
          buildSsmlMessage(requestId, params.voice, params.text, params.rateLabel),
        );
      } catch (err) {
        finishError(err);
      }
    });

    socket.on('message', (rawData: WebSocket.RawData, isBinary: boolean) => {
      if (settled) return;
      if (!isBinary) {
        const textMsg = rawData.toString('utf8');
        const headers = parseTextHeaders(textMsg);
        const msgPath = headers.Path;
        if (msgPath === 'turn.end') {
          socket.close(1000, 'done');
          return;
        }
        if (
          msgPath === 'response' ||
          msgPath === 'turn.start' ||
          msgPath === 'audio.metadata'
        ) {
          return;
        }
        finishError(new Error(`Path inesperado do Edge TTS: ${msgPath ?? 'vazio'}`));
        return;
      }

      try {
        const binary = Buffer.isBuffer(rawData)
          ? new Uint8Array(rawData.buffer, rawData.byteOffset, rawData.byteLength)
          : Array.isArray(rawData)
            ? new Uint8Array(Buffer.concat(rawData))
            : new Uint8Array(rawData as ArrayBuffer);

        const { headers, body } = parseBinaryAudioFrame(binary);
        if (headers.Path !== 'audio') return;
        if (headers['Content-Type'] === 'audio/mpeg' && body.byteLength > 0) {
          chunks.push(body);
        }
      } catch (err) {
        finishError(err);
      }
    });

    socket.on('close', () => {
      finishOk();
    });

    socket.on('error', (err) => {
      finishError(err);
    });
  });
}

async function handleTtsRequest(
  clientIp: string,
  rawInput: { text: unknown; voice?: unknown; rate?: unknown },
  res: express.Response,
): Promise<void> {
  let params: ValidatedTtsParams;
  try {
    params = validateTtsRequest(rawInput);
  } catch (err) {
    res.status(400).json({
      error: {
        code: 'INVALID_REQUEST',
        message: err instanceof Error ? err.message : 'Parâmetros inválidos.',
      },
    });
    return;
  }

  const cached = getCachedAudio(params.cacheKey);
  if (cached) {
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-TTS-Cache', 'HIT');
    res.status(200).send(Buffer.from(cached));
    return;
  }

  // AUD-R15: cache miss consome cota de síntese (por IP + teto do processo)
  const synthCheck = ttsAbuseGuard.checkSynthesis(clientIp);
  if (!synthCheck.allowed) {
    sendRateLimited(res, synthCheck.retryAfterSeconds);
    return;
  }

  try {
    const audioBytes = await synthesizeEdgeAudioNode(params);
    setCachedAudio(params.cacheKey, audioBytes);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-TTS-Cache', 'MISS');
    res.status(200).send(Buffer.from(audioBytes));
  } catch (err) {
    console.error('Edge TTS upstream error:', err);
    res.status(502).json({
      error: {
        code: 'TTS_UPSTREAM_ERROR',
        message: 'Falha ao sintetizar pronúncia no Edge TTS.',
      },
    });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4kb' }));

  app.get('/api/tts', async (req, res) => {
    const clientIp = enforceTtsAbuseProtection(req, res);
    if (!clientIp) return;
    if (!(await enforceSessionGate(req, res))) return;
    await handleTtsRequest(
      clientIp,
      {
        text: req.query.text,
        voice: req.query.voice,
        rate: req.query.rate,
      },
      res,
    );
  });

  app.post('/api/tts', async (req, res) => {
    const clientIp = enforceTtsAbuseProtection(req, res);
    if (!clientIp) return;
    if (!(await enforceSessionGate(req, res))) return;
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    await handleTtsRequest(
      clientIp,
      {
        text: body.text,
        voice: body.voice,
        rate: body.rate,
      },
      res,
    );
  });

  // AUT-R01/AUT-R02: login Google — valida o ID token e emite cookie de sessão
  app.post('/api/auth/google', async (req, res) => {
    const clientIp = enforceTtsAbuseProtection(req, res);
    if (!clientIp) return;
    if (isAuthDisabled(process.env) || !isAuthConfigured(process.env)) {
      res.status(503).json({
        error: {
          code: 'AUTH_UNAVAILABLE',
          message: 'Login não configurado no servidor.',
        },
      });
      return;
    }
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    if (typeof body.credential !== 'string' || !body.credential) {
      res.status(400).json({
        error: {
          code: 'INVALID_REQUEST',
          message: 'O campo "credential" é obrigatório.',
        },
      });
      return;
    }
    const identity = await verifyGoogleIdToken(
      body.credential,
      process.env.GOOGLE_CLIENT_ID as string,
    );
    if (!identity) {
      res.status(401).json({
        error: {
          code: 'AUTH_INVALID',
          message: 'Credencial Google inválida ou expirada.',
        },
      });
      return;
    }
    const cookie = await buildSessionCookie(
      identity,
      process.env.SESSION_SECRET as string,
    );
    res.setHeader('Set-Cookie', cookie);
    res.status(200).json({
      authenticated: true,
      email: identity.email,
      name: identity.name,
    });
  });

  // AUT-R04: estado da sessão; AUTH_DISABLED responde autenticado (dev)
  app.get('/api/auth/me', async (req, res) => {
    const clientIp = enforceTtsAbuseProtection(req, res);
    if (!clientIp) return;
    if (isAuthDisabled(process.env)) {
      res.status(200).json({
        authenticated: true,
        email: 'dev@localhost',
        name: 'Dev local',
        authDisabled: true,
      });
      return;
    }
    const session = process.env.SESSION_SECRET
      ? await readSessionFromCookies(req.get('cookie') ?? null, process.env.SESSION_SECRET)
      : null;
    res.status(200).json(
      session
        ? { authenticated: true, email: session.email, name: session.name }
        : { authenticated: false },
    );
  });

  // AUT-R04: logout expira o cookie imediatamente
  app.post('/api/auth/logout', async (req, res) => {
    const clientIp = enforceTtsAbuseProtection(req, res);
    if (!clientIp) return;
    res.setHeader('Set-Cookie', buildExpiredSessionCookie());
    res.status(200).json({ authenticated: false });
  });

  const httpServer = http.createServer(app);

  if (!IS_PRODUCTION) {
    const devUnregisterSwScript = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('workbox-')).map((k) => caches.delete(k)));
    await self.registration.unregister();
  })());
});
`.trim();

    app.get(['/sw.js', '/dev-sw.js'], (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(devUnregisterSwScript);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build dist/ não encontrado.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`VY Lexico server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
