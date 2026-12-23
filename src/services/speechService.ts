import {
  DEFAULT_EDGE_VOICE,
  DEFAULT_TTS_RATE,
  EdgeTtsVoiceId,
  formatSsmlRate,
  normalizeRatePercent,
} from '../../shared/edgeTtsCore';
import { TtsProvider } from '../domain/types';
import {
  AudioCacheStats,
  ITtsAudioCacheStore,
  ttsAudioCacheStore,
} from '../repositories/ttsAudioCacheStore';

export interface SpeechConfig {
  readonly provider: TtsProvider;
  readonly voice: EdgeTtsVoiceId;
  readonly rate: number;
}

export interface ISpeechAdapter {
  readonly isSupported: boolean;
  readonly isBrowserSpeechSupported: boolean;
  configure(config: Partial<SpeechConfig>): void;
  speakEnglish(text: string, rateOverride?: number): Promise<void>;
  speakEnglishViaBrowser(text: string, rateOverride?: number): Promise<void>;
  stop(): void;
  getCacheStats(): Promise<AudioCacheStats>;
  clearCache(): Promise<void>;
}

function speechLog(step: string, detail: unknown): void {
  if (import.meta.env.DEV) {
    console.info('[speech]', step, detail);
  }
}

/**
 * Adaptador de pronúncia com estratégia em camadas:
 * 1) Cache local persistente em IndexedDB (reprodução instantânea e 100% offline)
 * 2) Edge Neural TTS via /api/tts (Cloudflare Pages Function + Edge Cache / Express local)
 * 3) Fallback automático para Web Speech API do navegador se offline (sem cache) ou erro upstream
 */
class CachedEdgeSpeechAdapter implements ISpeechAdapter {
  private readonly cacheStore: ITtsAudioCacheStore;
  private config: SpeechConfig = {
    provider: 'edge',
    voice: DEFAULT_EDGE_VOICE,
    rate: DEFAULT_TTS_RATE,
  };

  private currentAudio: HTMLAudioElement | null = null;
  private currentObjectUrl: string | null = null;
  private activeAbortController: AbortController | null = null;
  private inFlightFetches = new Map<string, Promise<ArrayBuffer>>();
  private playbackToken = 0;

  constructor(cacheStore: ITtsAudioCacheStore = ttsAudioCacheStore) {
    this.cacheStore = cacheStore;
  }

  public get isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return typeof Audio !== 'undefined' || 'speechSynthesis' in window;
  }

  // AUD-R13: o botão TTS dedicado só aparece quando a Web Speech API existe
  public get isBrowserSpeechSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public configure(next: Partial<SpeechConfig>): void {
    this.config = {
      provider: next.provider ?? this.config.provider,
      voice: next.voice ?? this.config.voice,
      rate:
        typeof next.rate === 'number' && Number.isFinite(next.rate)
          ? next.rate
          : this.config.rate,
    };
  }

  // AUD-R07: novo speak cancela o anterior; texto vazio não é sintetizado; AUD-R09: provider browser usa Web Speech direto
  public speakEnglish(text: string, rateOverride?: number): Promise<void> {
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (!this.isSupported || !cleaned) return Promise.resolve();

    this.stop();
    const token = ++this.playbackToken;
    const effectiveRate = rateOverride ?? this.config.rate;
    speechLog('speak', { texto: cleaned, provider: this.config.provider, voz: this.config.voice, rate: effectiveRate });

    if (this.config.provider === 'browser') {
      this.speakViaBrowser(cleaned, effectiveRate);
      return Promise.resolve();
    }

    return this.speakViaCachedEdge(cleaned, this.config.voice, effectiveRate, token);
  }

  // AUD-R13: fala forçada pela Web Speech do navegador, sem cache nem rede, ignorando o provider configurado
  public speakEnglishViaBrowser(text: string, rateOverride?: number): Promise<void> {
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (!this.isBrowserSpeechSupported || !cleaned) return Promise.resolve();

    this.stop();
    speechLog('speak browser', { texto: cleaned, rate: rateOverride ?? this.config.rate });
    this.speakViaBrowser(cleaned, rateOverride ?? this.config.rate);
    return Promise.resolve();
  }

  public stop(): void {
    this.playbackToken += 1;

    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }

    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
        this.currentAudio.src = '';
      } catch {
        // noop
      }
      this.currentAudio = null;
    }

    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // noop
      }
    }
  }

  public async getCacheStats(): Promise<AudioCacheStats> {
    return this.cacheStore.getStats();
  }

  public async clearCache(): Promise<void> {
    await this.cacheStore.clear();
  }

  // AUD-R01: cadeia cache IndexedDB → /api/tts → fallback navegador; AUD-R05: offline/erro cai no TTS do navegador
  private async speakViaCachedEdge(
    text: string,
    voice: EdgeTtsVoiceId,
    rate: number,
    token: number,
  ): Promise<void> {
    const rateLabel = formatSsmlRate(normalizeRatePercent(rate));
    const cacheKey = `${voice}::${rateLabel}::${text.toLowerCase()}`;

    try {
      // 1) Verifica cache persistente IndexedDB primeiro (funciona 100% offline)
      let audioBuffer = await this.cacheStore.get(cacheKey);
      if (token !== this.playbackToken) return;
      speechLog(audioBuffer ? 'cache hit' : 'cache miss', { texto: text, voz: voice, rate: rateLabel });

      // 2) Se não estiver em cache, busca na Cloudflare Function /api/tts
      if (!audioBuffer) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          speechLog('offline, usando fallback do navegador', text);
          this.speakViaBrowser(text, rate);
          return;
        }
        audioBuffer = await this.fetchAndCacheAudio(
          text,
          voice,
          rateLabel,
          cacheKey,
        );
      }

      if (token !== this.playbackToken) return;
      await this.playArrayBuffer(audioBuffer, token);
    } catch (err) {
      if (token !== this.playbackToken) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      speechLog('erro, usando fallback do navegador', err instanceof Error ? `${err.name}: ${err.message}` : err);
      // Fallback transparente para o TTS do navegador em caso de falha de rede ou bloqueio de autoplay
      this.speakViaBrowser(text, rate);
    }
  }

  // AUD-R10: requisições simultâneas da mesma chave compartilham a Promise em voo; AUD-R08: resposta não-áudio ou vazia é erro
  private fetchAndCacheAudio(
    text: string,
    voice: EdgeTtsVoiceId,
    rateLabel: string,
    cacheKey: string,
  ): Promise<ArrayBuffer> {
    const existingFlight = this.inFlightFetches.get(cacheKey);
    if (existingFlight) {
      return existingFlight;
    }

    const controller = new AbortController();
    this.activeAbortController = controller;

    const params = new URLSearchParams({
      text,
      voice,
      rate: rateLabel,
    });

    const promise = fetch(`/api/tts?${params.toString()}`, {
      method: 'GET',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} ao sintetizar áudio Edge TTS.`);
        }
        const contentType = response.headers.get('content-type') ?? '';
        if (!contentType.includes('audio')) {
          throw new Error('Resposta inesperada do servidor de áudio.');
        }
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength === 0) {
          throw new Error('Áudio retornado vazio.');
        }
        speechLog('tts baixado', `${(buffer.byteLength / 1024).toFixed(1)} KiB`);
        void this.cacheStore.put(cacheKey, buffer);
        return buffer;
      })
      .finally(() => {
        this.inFlightFetches.delete(cacheKey);
        if (this.activeAbortController === controller) {
          this.activeAbortController = null;
        }
      });

    this.inFlightFetches.set(cacheKey, promise);
    return promise;
  }

  private async playArrayBuffer(
    audioBuffer: ArrayBuffer,
    token: number,
  ): Promise<void> {
    if (token !== this.playbackToken) return;
    const blob = new Blob([audioBuffer], { type: 'audio/mpeg' });
    const objectUrl = URL.createObjectURL(blob);
    const audio = new Audio(objectUrl);

    this.currentObjectUrl = objectUrl;
    this.currentAudio = audio;

    const cleanup = () => {
      if (this.currentObjectUrl === objectUrl) {
        URL.revokeObjectURL(objectUrl);
        this.currentObjectUrl = null;
      }
      if (this.currentAudio === audio) {
        this.currentAudio = null;
      }
    };

    audio.addEventListener('ended', () => {
      speechLog('fim da reprodução', `${audio.duration.toFixed(2)}s tocados`);
      cleanup();
    }, { once: true });
    audio.addEventListener('error', () => {
      if (this.currentAudio === audio) {
        speechLog('erro no elemento de áudio', audio.error ? `code ${audio.error.code}: ${audio.error.message}` : 'desconhecido');
      }
      cleanup();
    }, { once: true });

    speechLog('play() chamado', `${(audioBuffer.byteLength / 1024).toFixed(1)} KiB em blob`);
    try {
      await audio.play();
      speechLog('reproduzindo', 'play() aceito pelo navegador');
    } catch (err) {
      speechLog('play() rejeitado', err instanceof Error ? `${err.name}: ${err.message}` : err);
      throw err;
    }
  }

  private speakViaBrowser(text: string, rate: number): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      speechLog('fallback indisponível', 'speechSynthesis não existe neste navegador');
      return;
    }
    try {
      speechLog('fallback navegador', text);
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = Math.max(0.6, Math.min(1.4, rate));

      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find((v) => v.lang === 'en-US' && v.localService) ??
        voices.find((v) => v.lang.startsWith('en-US')) ??
        voices.find((v) => v.lang.startsWith('en'));

      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      // Silencia falhas em ambientes sem síntese de voz ativa
    }
  }
}

export const speechService: ISpeechAdapter = new CachedEdgeSpeechAdapter();
