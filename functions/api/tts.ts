import {
  buildSpeechConfigMessage,
  buildSsmlMessage,
  buildSynthesisUrl,
  concatAudioChunks,
  EDGE_UPGRADE_HEADERS,
  makeConnectionId,
  makeMuid,
  parseBinaryAudioFrame,
  parseTextHeaders,
  ValidatedTtsParams,
  validateTtsRequest,
} from '../../shared/edgeTtsCore';
import {
  enforceAbuseProtection,
  jsonError,
  rateLimitedResponse,
  sessionGateResponse,
} from '../_utils';
import type { AbusePreCheck, PagesFunctionContext } from '../_utils';

/**
 * Cloudflare Pages Function — /api/tts
 *
 * Implementa síntese neural do Microsoft Edge Read Aloud nativamente no runtime
 * Cloudflare Workers (inspirado em DIYgod/cloudflare-edge-tts) com cache em
 * múltiplas camadas:
 *   1) Cloudflare Edge Cache (caches.default) com Cache-Control imutável (1 ano)
 *   2) Cloudflare R2 opcional (binding TTS_AUDIO_CACHE) para persistência global
 *   3) Cache local no navegador (IndexedDB) no cliente PWA
 */

interface CloudflareWebSocket extends WebSocket {
  accept(): void;
}

interface CloudflareUpgradeResponse extends Response {
  readonly webSocket?: CloudflareWebSocket;
}

// AUD-R06: resposta MP3 com cache imutável de 1 ano no edge
const IMMUTABLE_AUDIO_CACHE_CONTROL = 'public, max-age=31536000, immutable';

async function toUint8Array(data: unknown): Promise<Uint8Array | null> {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    return new Uint8Array(await data.arrayBuffer());
  }
  return null;
}

async function synthesizeEdgeAudioInWorker(
  params: ValidatedTtsParams,
): Promise<Uint8Array> {
  const connectionId = makeConnectionId();
  const requestId = makeConnectionId();
  const websocketUrl = buildSynthesisUrl('https', connectionId);

  const response = (await fetch(websocketUrl, {
    headers: {
      ...EDGE_UPGRADE_HEADERS,
      Cookie: `muid=${makeMuid()};`,
    },
  })) as CloudflareUpgradeResponse;

  if (response.status !== 101 || !response.webSocket) {
    throw new Error(`Falha no handshake WebSocket Edge TTS (HTTP ${response.status}).`);
  }

  const socket = response.webSocket;
  socket.accept();

  return new Promise<Uint8Array>((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    let settled = false;

    const finishError = (err: unknown) => {
      if (settled) return;
      settled = true;
      try {
        socket.close(1011, 'error');
      } catch {
        // noop
      }
      reject(err instanceof Error ? err : new Error(String(err)));
    };

    const finishOk = () => {
      if (settled) return;
      settled = true;
      if (chunks.length === 0) {
        reject(new Error('Nenhum dado de áudio retornado pelo Edge TTS.'));
        return;
      }
      resolve(concatAudioChunks(chunks));
    };

    socket.addEventListener('message', (event: MessageEvent) => {
      if (settled) return;
      const data = event.data;

      if (typeof data === 'string') {
        const headers = parseTextHeaders(data);
        const path = headers.Path;
        if (path === 'turn.end') {
          try {
            socket.close(1000, 'done');
          } catch {
            finishOk();
          }
          return;
        }
        if (
          path === 'response' ||
          path === 'turn.start' ||
          path === 'audio.metadata'
        ) {
          return;
        }
        finishError(new Error(`Path de texto inesperado: ${path ?? 'desconhecido'}`));
        return;
      }

      void toUint8Array(data)
        .then((binary) => {
          if (settled || !binary) return;
          const { headers, body } = parseBinaryAudioFrame(binary);
          if (headers.Path !== 'audio') return;
          if (headers['Content-Type'] === 'audio/mpeg' && body.byteLength > 0) {
            chunks.push(body);
          }
        })
        .catch(finishError);
    });

    socket.addEventListener('close', () => {
      finishOk();
    });

    socket.addEventListener('error', (event) => {
      finishError(event);
    });

    try {
      socket.send(buildSpeechConfigMessage());
      socket.send(
        buildSsmlMessage(requestId, params.voice, params.text, params.rateLabel),
      );
    } catch (err) {
      finishError(err);
    }
  });
}

function buildCanonicalCacheUrl(origin: string, params: ValidatedTtsParams): Request {
  const url = new URL('/api/tts', origin);
  url.searchParams.set('text', params.text.toLowerCase());
  url.searchParams.set('voice', params.voice);
  url.searchParams.set('rate', params.rateLabel);
  return new Request(url.toString(), { method: 'GET' });
}

function buildR2ObjectKey(params: ValidatedTtsParams): string {
  const safeText = encodeURIComponent(params.text.toLowerCase());
  return `tts/v1/${params.voice}/${params.rateLabel}/${safeText}.mp3`;
}

async function resolveWithCache(
  context: PagesFunctionContext,
  params: ValidatedTtsParams,
  preCheck: AbusePreCheck,
): Promise<Response> {
  const origin = new URL(context.request.url).origin;
  const cacheRequest = buildCanonicalCacheUrl(origin, params);
  const edgeCache = (
    globalThis.caches as unknown as { default?: Cache } | undefined
  )?.default;

  // 1) Cloudflare Edge Cache (PoP mais próximo)
  if (edgeCache) {
    const cached = await edgeCache.match(cacheRequest);
    if (cached) {
      const headers = new Headers(cached.headers);
      headers.set('X-TTS-Cache', 'EDGE-HIT');
      return new Response(cached.body, { status: 200, headers });
    }
  }

  // 2) Cloudflare R2 opcional (persistência global entre PoPs)
  const r2Bucket = context.env?.TTS_AUDIO_CACHE;
  const r2Key = buildR2ObjectKey(params);
  if (r2Bucket) {
    try {
      const r2Object = await r2Bucket.get(r2Key);
      if (r2Object) {
        const bytes = await r2Object.arrayBuffer();
        const response = new Response(bytes, {
          status: 200,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Cache-Control': IMMUTABLE_AUDIO_CACHE_CONTROL,
            'X-TTS-Cache': 'R2-HIT',
          },
        });
        if (edgeCache) {
          context.waitUntil(edgeCache.put(cacheRequest, response.clone()));
        }
        return response;
      }
    } catch {
      // Se R2 falhar momentaneamente, segue para síntese upstream
    }
  }

  // AUD-R15: cache miss consome cota de síntese (por IP + teto do isolate)
  const synthCheck = preCheck.guard.checkSynthesis(preCheck.ip);
  if (!synthCheck.allowed) {
    return rateLimitedResponse(synthCheck.retryAfterSeconds);
  }

  // 3) Síntese ao vivo via Microsoft Edge Neural TTS WebSocket
  const audioBytes = await synthesizeEdgeAudioInWorker(params);
  const audioBuffer = audioBytes.buffer.slice(
    audioBytes.byteOffset,
    audioBytes.byteOffset + audioBytes.byteLength,
  ) as ArrayBuffer;

  const response = new Response(audioBuffer, {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': IMMUTABLE_AUDIO_CACHE_CONTROL,
      'X-TTS-Cache': 'MISS',
    },
  });

  if (edgeCache) {
    context.waitUntil(edgeCache.put(cacheRequest, response.clone()));
  }
  if (r2Bucket) {
    context.waitUntil(
      r2Bucket.put(r2Key, audioBuffer, {
        httpMetadata: {
          contentType: 'audio/mpeg',
          cacheControl: IMMUTABLE_AUDIO_CACHE_CONTROL,
        },
      }),
    );
  }

  return response;
}

export const onRequestGet = async (
  context: PagesFunctionContext,
): Promise<Response> => {
  const preCheck = enforceAbuseProtection(context);
  if (preCheck.response) return preCheck.response;

  // AUT-R05: sessão obrigatória antes de validar/sintetizar
  const authBlock = await sessionGateResponse(context);
  if (authBlock) return authBlock;

  const url = new URL(context.request.url);
  let params: ValidatedTtsParams;
  try {
    params = validateTtsRequest({
      text: url.searchParams.get('text'),
      voice: url.searchParams.get('voice'),
      rate: url.searchParams.get('rate'),
    });
  } catch (err) {
    return jsonError(
      400,
      'INVALID_REQUEST',
      err instanceof Error ? err.message : 'Parâmetros inválidos.',
    );
  }

  try {
    return await resolveWithCache(context, params, preCheck);
  } catch (err) {
    console.error('Edge TTS Cloudflare error:', err);
    return jsonError(
      502,
      'TTS_UPSTREAM_ERROR',
      'Não foi possível sintetizar o áudio no momento.',
    );
  }
};

export const onRequestPost = async (
  context: PagesFunctionContext,
): Promise<Response> => {
  const preCheck = enforceAbuseProtection(context);
  if (preCheck.response) return preCheck.response;

  // AUT-R05: sessão obrigatória antes de validar/sintetizar
  const authBlock = await sessionGateResponse(context);
  if (authBlock) return authBlock;

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return jsonError(400, 'INVALID_REQUEST', 'Corpo JSON inválido.');
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonError(400, 'INVALID_REQUEST', 'O corpo deve ser um objeto JSON.');
  }

  const record = body as Record<string, unknown>;
  let params: ValidatedTtsParams;
  try {
    params = validateTtsRequest({
      text: record.text,
      voice: record.voice,
      rate: record.rate,
    });
  } catch (err) {
    return jsonError(
      400,
      'INVALID_REQUEST',
      err instanceof Error ? err.message : 'Parâmetros inválidos.',
    );
  }

  try {
    return await resolveWithCache(context, params, preCheck);
  } catch (err) {
    console.error('Edge TTS Cloudflare error:', err);
    return jsonError(
      502,
      'TTS_UPSTREAM_ERROR',
      'Não foi possível sintetizar o áudio no momento.',
    );
  }
};
