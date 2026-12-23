import assert from 'node:assert/strict';
import { beforeEach, test, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { setAuthState } from './authService';
import { speechService } from './speechService';
import { ttsAudioCacheStore } from '../repositories/ttsAudioCacheStore';

class FakeAudio {
  static instances: FakeAudio[] = [];
  src = '';
  currentTime = 0;
  paused = true;
  private listeners = new Map<string, Array<() => void>>();
  constructor(public url: string) {
    FakeAudio.instances.push(this);
  }
  async play() {
    this.paused = false;
  }
  pause() {
    this.paused = true;
  }
  addEventListener(ev: string, cb: () => void) {
    this.listeners.set(ev, [...(this.listeners.get(ev) ?? []), cb]);
  }
}

const speakCalls: string[] = [];
let cancelCount = 0;

async function flush(times = 12) {
  for (let i = 0; i < times; i++) {
    await new Promise((r) => setTimeout(r, 0));
  }
}

function audioResponse(bytes = 5) {
  return {
    ok: true,
    headers: { get: (h: string) => (h === 'content-type' ? 'audio/mpeg' : null) },
    arrayBuffer: async () => new Uint8Array(bytes).buffer,
  } as unknown as Response;
}

beforeEach(async () => {
  vi.restoreAllMocks();
  FakeAudio.instances = [];
  speakCalls.length = 0;
  cancelCount = 0;

  (globalThis as unknown as Record<string, unknown>).Audio = FakeAudio;
  if (!('createObjectURL' in URL)) {
    (URL as unknown as Record<string, unknown>).createObjectURL = () => 'blob:fake';
    (URL as unknown as Record<string, unknown>).revokeObjectURL = () => {};
  } else {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  }
  Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
  (window as unknown as Record<string, unknown>).speechSynthesis = {
    cancel: () => {
      cancelCount += 1;
    },
    speak: (u: { text: string }) => {
      speakCalls.push(u.text);
    },
    getVoices: () => [],
  };
  (window as unknown as Record<string, unknown>).SpeechSynthesisUtterance = class {
    constructor(public text: string) {}
  };

  speechService.configure({ provider: 'edge', voice: 'en-US-AvaMultilingualNeural', rate: 0.95 });
  speechService.stop();
  // AUT-R05: a rede só é chamada com sessão válida — testes assumem usuário logado
  setAuthState({ authenticated: true, email: 't@test.dev', name: 'T', loading: false, authDisabled: false });
  await ttsAudioCacheStore.clear();
});

test('AUD-R01: cache miss busca /api/tts e hit posterior não faz rede', async () => {
  const fetchMock = vi.fn().mockResolvedValue(audioResponse());
  vi.stubGlobal('fetch', fetchMock);

  speechService.speakEnglish('hello');
  await flush();
  assert.equal(fetchMock.mock.calls.length, 1, 'primeira vez vai à rede');
  assert.ok(FakeAudio.instances.length >= 1, 'áudio reproduzido');

  speechService.speakEnglish('hello');
  await flush();
  assert.equal(fetchMock.mock.calls.length, 1, 'segunda vez vem do cache sem rede');
});

test('AUD-R05: offline sem cache cai no TTS do navegador sem chamar rede', async () => {
  const fetchMock = vi.fn().mockResolvedValue(audioResponse());
  vi.stubGlobal('fetch', fetchMock);
  Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });

  speechService.speakEnglish('offline word');
  await flush();
  assert.equal(fetchMock.mock.calls.length, 0);
  assert.ok(speakCalls.includes('offline word'), 'fallback navegador usado');
});

test('AUT-R06: sem sessão não faz fetch e cai na voz do navegador', async () => {
  const fetchMock = vi.fn().mockResolvedValue(audioResponse());
  vi.stubGlobal('fetch', fetchMock);
  setAuthState({ authenticated: false, loading: false });

  speechService.speakEnglish('anonymous word');
  await flush();
  assert.equal(fetchMock.mock.calls.length, 0, 'não chama a rede deslogado');
  assert.ok(speakCalls.includes('anonymous word'), 'fallback navegador usado');
});

test('AUD-R05: erro upstream aciona fallback do navegador', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
  speechService.speakEnglish('fallback test');
  await flush();
  assert.ok(speakCalls.includes('fallback test'));
});

test('AUD-R07: texto vazio não é sintetizado e novo speak cancela anterior', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(audioResponse()));
  speechService.speakEnglish('   ');
  await flush();
  assert.equal(speakCalls.length, 0);
  assert.equal(FakeAudio.instances.length, 0);

  const beforeCancel = cancelCount;
  speechService.speakEnglish('first');
  speechService.speakEnglish('second');
  await flush();
  assert.ok(cancelCount > beforeCancel || FakeAudio.instances.length <= 1, 'speak anterior cancelado');
});

test('AUD-R08: resposta sem content-type de áudio aciona fallback do navegador', async () => {
  const badResponse = {
    ok: true,
    headers: { get: () => 'text/html' },
    arrayBuffer: async () => new Uint8Array(5).buffer,
  } as unknown as Response;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(badResponse));
  speechService.speakEnglish('bad content');
  await flush();
  assert.ok(speakCalls.includes('bad content'), 'fallback navegador após resposta inválida');
});

test('AUD-R09: provider browser usa Web Speech diretamente sem rede', async () => {
  const fetchMock = vi.fn().mockResolvedValue(audioResponse());
  vi.stubGlobal('fetch', fetchMock);
  speechService.configure({ provider: 'browser' });
  speechService.speakEnglish('browser mode');
  await flush();
  assert.equal(fetchMock.mock.calls.length, 0);
  assert.ok(speakCalls.includes('browser mode'));
});

test('AUD-R13: speakEnglishViaBrowser usa Web Speech ignorando o provider edge', async () => {
  const fetchMock = vi.fn().mockResolvedValue(audioResponse());
  vi.stubGlobal('fetch', fetchMock);
  speechService.configure({ provider: 'edge' });
  await speechService.speakEnglishViaBrowser('browser button');
  assert.equal(fetchMock.mock.calls.length, 0);
  assert.ok(speakCalls.includes('browser button'));
});

test('AUD-R07: speak posterior não aborta síntese em voo, que conclui gravando no cache', async () => {
  const resolvers: Array<(r: Response) => void> = [];
  const fetchMock = vi.fn().mockImplementation(
    () =>
      new Promise((resolve) => {
        resolvers.push(resolve as (r: Response) => void);
      }),
  );
  vi.stubGlobal('fetch', fetchMock);

  void speechService.speakEnglish('primeira frase longa');
  await flush(3);
  void speechService.speakEnglish('segunda frase longa');
  await flush(3);
  assert.equal(fetchMock.mock.calls.length, 2, 'as duas sínteses seguem sem abort');

  resolvers.forEach((resolve) => resolve(audioResponse()));
  await flush();

  await speechService.speakEnglish('primeira frase longa');
  await flush();
  assert.equal(fetchMock.mock.calls.length, 2, 'primeira frase veio do cache sem nova rede');
});

test('AUD-R10: re-speak do mesmo texto durante o fetch compartilha a promise e reproduz', async () => {
  let resolveFetch: ((r: Response) => void) | null = null;
  const fetchMock = vi.fn().mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveFetch = resolve as (r: Response) => void;
      }),
  );
  vi.stubGlobal('fetch', fetchMock);

  void speechService.speakEnglish('mesma frase');
  await flush(3);
  void speechService.speakEnglish('mesma frase');
  await flush(3);
  assert.equal(fetchMock.mock.calls.length, 1, 'dedup compartilha a requisição');

  if (resolveFetch) (resolveFetch as (r: Response) => void)(audioResponse());
  await flush();
  assert.ok(FakeAudio.instances.length >= 1, 'áudio reproduz após a promise resolver');
});

test('AUD-R10: chamadas simultâneas da mesma chave dividem uma única requisição', async () => {
  let resolveFetch: ((r: Response) => void) | null = null;
  const fetchMock = vi.fn().mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveFetch = resolve as (r: Response) => void;
      }),
  );
  vi.stubGlobal('fetch', fetchMock);

  speechService.speakEnglish('dedup');
  speechService.speakEnglish('dedup');
  await flush(3);
  assert.equal(fetchMock.mock.calls.length, 1, 'apenas uma requisição em voo');
  if (resolveFetch) (resolveFetch as (r: Response) => void)(audioResponse());
  await flush();
});

test('speakEnglish mantém a promise pendente até o backend entregar o áudio para reprodução', async () => {
  let resolveFetch: ((r: Response) => void) | null = null;
  const fetchMock = vi.fn().mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveFetch = resolve as (r: Response) => void;
      }),
  );
  vi.stubGlobal('fetch', fetchMock);

  const playback = speechService.speakEnglish('loading state');
  let settled = false;
  void playback.then(() => {
    settled = true;
  });

  await flush(4);
  assert.equal(settled, false, 'promise continua pendente durante o fetch do TTS');

  if (resolveFetch) (resolveFetch as (r: Response) => void)(audioResponse());
  await flush();
  assert.equal(settled, true, 'promise resolve quando o áudio começa a tocar');
});
