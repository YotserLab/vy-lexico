import { generateSecMsGec } from './secMsGec.ts';

export interface EdgeTtsVoiceOption {
  readonly id: EdgeTtsVoiceId;
  readonly label: string;
  readonly accent: string;
}

export const EDGE_TTS_VOICES = [
  {
    id: 'en-US-AvaMultilingualNeural',
    label: 'Ava (Natural)',
    accent: 'Inglês EUA',
  },
  {
    id: 'en-US-AndrewMultilingualNeural',
    label: 'Andrew (Natural)',
    accent: 'Inglês EUA',
  },
  {
    id: 'en-US-JennyNeural',
    label: 'Jenny (Clara)',
    accent: 'Inglês EUA',
  },
  {
    id: 'en-US-GuyNeural',
    label: 'Guy (Clara)',
    accent: 'Inglês EUA',
  },
  {
    id: 'en-GB-SoniaNeural',
    label: 'Sonia (Britânica)',
    accent: 'Inglês UK',
  },
  {
    id: 'en-GB-RyanNeural',
    label: 'Ryan (Britânico)',
    accent: 'Inglês UK',
  },
] as const;

export type EdgeTtsVoiceId = (typeof EDGE_TTS_VOICES)[number]['id'];

export const DEFAULT_EDGE_VOICE: EdgeTtsVoiceId = 'en-US-AvaMultilingualNeural';
export const DEFAULT_TTS_RATE = 0.95;
export const MAX_TTS_TEXT_LENGTH = 120;

const ALLOWED_VOICE_SET = new Set<string>(EDGE_TTS_VOICES.map((v) => v.id));

const READALOUD_BASE =
  'speech.platform.bing.com/consumer/speech/synthesize/readaloud';
export const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const SYNTHESIS_HTTP_URL = `https://${READALOUD_BASE}/edge/v1`;
const SYNTHESIS_WSS_URL = `wss://${READALOUD_BASE}/edge/v1`;

const CHROMIUM_FULL_VERSION = '143.0.3650.75';
const CHROMIUM_MAJOR_VERSION = CHROMIUM_FULL_VERSION.split('.')[0];
export const SEC_MS_GEC_VERSION = `2-${CHROMIUM_FULL_VERSION}`;

export const EDGE_BASE_HEADERS = {
  'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_MAJOR_VERSION}.0.0.0 Safari/537.36 Edg/${CHROMIUM_MAJOR_VERSION}.0.0.0`,
  'Accept-Language': 'en-US,en;q=0.9',
} as const;

export const EDGE_UPGRADE_HEADERS = {
  ...EDGE_BASE_HEADERS,
  'Accept-Encoding': 'gzip, deflate, br, zstd',
  Pragma: 'no-cache',
  'Cache-Control': 'no-cache',
  'Sec-WebSocket-Version': '13',
  Upgrade: 'websocket',
} as const;

export interface ValidatedTtsParams {
  readonly text: string;
  readonly voice: EdgeTtsVoiceId;
  readonly ratePercent: number;
  readonly rateLabel: string;
  readonly cacheKey: string;
}

// AUD-R03: apenas as 6 vozes do catálogo são aceitas
export function isAllowedEdgeVoice(value: unknown): value is EdgeTtsVoiceId {
  return typeof value === 'string' && ALLOWED_VOICE_SET.has(value);
}

/**
 * Converte fator de velocidade (ex.: 0.85, 0.95, 1.0, 1.1) para percentual SSML
 * estritamente limitado entre -30% e +30%.
 */
// AUD-R04: rate normalizado entre -30% e +30%, padrão -5%
export function normalizeRatePercent(rawRate: unknown): number {
  if (rawRate === undefined || rawRate === null || rawRate === '') {
    return -5; // equivalente a 0.95x
  }

  let parsed: number;
  if (typeof rawRate === 'string') {
    const trimmed = rawRate.trim();
    if (trimmed.endsWith('%')) {
      parsed = Number.parseFloat(trimmed.slice(0, -1));
      if (!Number.isFinite(parsed)) return -5;
      return Math.max(-30, Math.min(30, Math.round(parsed)));
    }
    parsed = Number.parseFloat(trimmed);
  } else if (typeof rawRate === 'number') {
    parsed = rawRate;
  } else {
    return -5;
  }

  if (!Number.isFinite(parsed)) return -5;
  // Valores no intervalo [0.5, 1.5] são tratados como multiplicador (ex.: 0.95 -> -5%)
  if (parsed >= 0.5 && parsed <= 1.5) {
    const pct = Math.round((parsed - 1) * 100);
    return Math.max(-30, Math.min(30, pct));
  }
  return Math.max(-30, Math.min(30, Math.round(parsed)));
}

export function formatSsmlRate(ratePercent: number): string {
  const clamped = Math.max(-30, Math.min(30, Math.round(ratePercent)));
  return `${clamped >= 0 ? '+' : ''}${clamped}%`;
}

// AUD-R06: validação de entrada do endpoint — texto ≤120 chars, voz allowlist, rate
export function validateTtsRequest(input: {
  text: unknown;
  voice?: unknown;
  rate?: unknown;
}): ValidatedTtsParams {
  if (typeof input.text !== 'string') {
    throw new Error('O campo "text" é obrigatório.');
  }

  const cleaned = removeInvalidXmlCharacters(input.text).replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    throw new Error('O texto para pronúncia não pode estar vazio.');
  }
  if (cleaned.length > MAX_TTS_TEXT_LENGTH) {
    throw new Error(
      `O texto excede o limite máximo de ${MAX_TTS_TEXT_LENGTH} caracteres.`,
    );
  }

  let voice: EdgeTtsVoiceId = DEFAULT_EDGE_VOICE;
  if (input.voice !== undefined && input.voice !== null && input.voice !== '') {
    if (!isAllowedEdgeVoice(input.voice)) {
      throw new Error('Voz solicitada não está na lista permitida.');
    }
    voice = input.voice;
  }

  const ratePercent = normalizeRatePercent(input.rate);
  const rateLabel = formatSsmlRate(ratePercent);
  const cacheKey = `${voice}::${rateLabel}::${cleaned.toLowerCase()}`;

  return {
    text: cleaned,
    voice,
    ratePercent,
    rateLabel,
    cacheKey,
  };
}

export function normalizeVoiceName(voice: string): string {
  const trimmed = voice.trim();
  const providerMatch = /^([a-z]{2,}-[A-Z]{2,})-([^:]+):.+Neural$/.exec(trimmed);
  if (providerMatch) {
    const [, locale, baseName] = providerMatch;
    return normalizeVoiceName(`${locale}-${baseName}Neural`);
  }

  const shortMatch = /^([a-z]{2,})-([A-Z]{2,})-(.+Neural)$/.exec(trimmed);
  if (!shortMatch) {
    return trimmed;
  }

  const [, lang] = shortMatch;
  let [, , region, name] = shortMatch;
  if (name.includes('-')) {
    const [regionSuffix, ...nameParts] = name.split('-');
    region += `-${regionSuffix}`;
    name = nameParts.join('-');
  }

  return `Microsoft Server Speech Text to Speech Voice (${lang}-${region}, ${name})`;
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function removeInvalidXmlCharacters(text: string): string {
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, ' ');
}

export function makeConnectionId(): string {
  return globalThis.crypto.randomUUID().replace(/-/g, '');
}

export function makeMuid(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function buildSynthesisUrl(
  protocol: 'https' | 'wss',
  connectionId: string,
): string {
  const secMsGec = generateSecMsGec(TRUSTED_CLIENT_TOKEN);
  const url = new URL(protocol === 'wss' ? SYNTHESIS_WSS_URL : SYNTHESIS_HTTP_URL);
  url.searchParams.set('TrustedClientToken', TRUSTED_CLIENT_TOKEN);
  url.searchParams.set('Sec-MS-GEC', secMsGec);
  url.searchParams.set('Sec-MS-GEC-Version', SEC_MS_GEC_VERSION);
  url.searchParams.set('ConnectionId', connectionId);
  return url.toString();
}

function edgeTimestamp(): string {
  return new Date().toISOString().replace(/[-:.]/g, '').slice(0, -1);
}

export function buildSpeechConfigMessage(): string {
  return (
    `X-Timestamp:${edgeTimestamp()}\r\n` +
    'Content-Type:application/json; charset=utf-8\r\n' +
    'Path:speech.config\r\n\r\n' +
    '{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n'
  );
}

export function buildSsmlMessage(
  requestId: string,
  voice: EdgeTtsVoiceId,
  text: string,
  rateLabel: string,
): string {
  const normalizedVoice = normalizeVoiceName(voice);
  const ssml =
    "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>" +
    `<voice name='${normalizedVoice}'><prosody pitch='+0Hz' rate='${rateLabel}' volume='+0%'>${escapeXml(
      removeInvalidXmlCharacters(text),
    )}</prosody></voice></speak>`;

  return (
    `X-RequestId:${requestId}\r\n` +
    'Content-Type:application/ssml+xml\r\n' +
    `X-Timestamp:${edgeTimestamp()}Z\r\n` +
    'Path:ssml\r\n\r\n' +
    ssml
  );
}

export function parseTextHeaders(message: string): Record<string, string> {
  const separator = message.indexOf('\r\n\r\n');
  const headerText = separator >= 0 ? message.slice(0, separator) : message;
  const headers: Record<string, string> = {};
  for (const line of headerText.split('\r\n')) {
    const colonIndex = line.indexOf(':');
    if (colonIndex <= 0) continue;
    headers[line.slice(0, colonIndex)] = line.slice(colonIndex + 1).trim();
  }
  return headers;
}

export function parseBinaryAudioFrame(data: Uint8Array): {
  readonly headers: Record<string, string>;
  readonly body: Uint8Array;
} {
  if (data.length < 2) {
    throw new Error('Frame binário do WebSocket sem tamanho de cabeçalho.');
  }
  const headerLength = (data[0] << 8) | data[1];
  if (data.length < 2 + headerLength) {
    throw new Error('Frame binário do WebSocket truncado.');
  }

  const headerText = new TextDecoder().decode(data.slice(2, 2 + headerLength));
  const headers: Record<string, string> = {};
  for (const line of headerText.split('\r\n')) {
    const colonIndex = line.indexOf(':');
    if (colonIndex <= 0) continue;
    headers[line.slice(0, colonIndex)] = line.slice(colonIndex + 1).trim();
  }

  return {
    headers,
    body: data.slice(2 + headerLength),
  };
}

export function concatAudioChunks(chunks: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) {
    total += chunk.byteLength;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}
