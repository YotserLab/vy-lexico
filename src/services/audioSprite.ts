export interface SpriteClip {
  readonly word: string;
  readonly start: number;
  readonly end: number;
}

export interface SpriteManifest {
  readonly audio: string;
  readonly voice: string;
  readonly rate: string;
  readonly clips: readonly SpriteClip[];
}

export interface SpriteClipSegment {
  readonly start: number;
  readonly duration: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function assertFiniteNumber(value: unknown, field: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Campo ${field} deve ser um número finito.`);
  }
}

export function parseSpriteManifest(input: unknown): SpriteManifest {
  if (!isRecord(input)) {
    throw new Error('Manifesto de audio sprite inválido.');
  }
  if (typeof input.audio !== 'string' || !input.audio.trim()) {
    throw new Error('Manifesto de audio sprite sem arquivo de áudio.');
  }
  if (!Array.isArray(input.clips)) {
    throw new Error('Manifesto de audio sprite sem lista de clips.');
  }

  const clips = input.clips.map((rawClip, index) => {
    if (!isRecord(rawClip)) {
      throw new Error(`Clip ${index} inválido.`);
    }
    if (typeof rawClip.word !== 'string' || !rawClip.word.trim()) {
      throw new Error(`Clip ${index} sem palavra.`);
    }
    assertFiniteNumber(rawClip.start, `clips[${index}].start`);
    assertFiniteNumber(rawClip.end, `clips[${index}].end`);
    if (rawClip.start < 0 || rawClip.end <= rawClip.start) {
      throw new Error(`Clip ${index} tem tempo inválido: start deve ser >= 0 e end deve ser maior que start.`);
    }
    return {
      word: rawClip.word.trim(),
      start: rawClip.start,
      end: rawClip.end,
    };
  });

  return {
    audio: input.audio,
    voice: typeof input.voice === 'string' ? input.voice : '',
    rate: typeof input.rate === 'string' ? input.rate : '',
    clips,
  };
}

export function getSpriteClipSegment(
  manifest: SpriteManifest,
  word: string,
): SpriteClipSegment {
  const normalized = word.trim().toLowerCase();
  const clip = manifest.clips.find(
    (candidate) => candidate.word.toLowerCase() === normalized,
  );
  if (!clip) {
    throw new Error(`Palavra não encontrada no audio sprite: ${word}`);
  }
  return {
    start: clip.start,
    duration: Number((clip.end - clip.start).toFixed(6)),
  };
}

function spriteLog(step: string, detail: unknown): void {
  if (import.meta.env.DEV) {
    console.info('[audioSprite]', step, detail);
  }
}

export class AudioSpritePlayer {
  private manifestPromise: Promise<SpriteManifest> | null = null;
  private audioBufferPromise: Promise<AudioBuffer> | null = null;
  private audioContext: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;

  public constructor(private readonly manifestUrl: string) {}

  public loadManifest(): Promise<SpriteManifest> {
    if (!this.manifestPromise) {
      spriteLog('carregando manifesto', this.manifestUrl);
      this.manifestPromise = fetch(this.manifestUrl)
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status} ao carregar manifesto do sprite.`);
          }
          const manifest = parseSpriteManifest(await response.json());
          spriteLog('manifesto carregado', { clips: manifest.clips.length, audio: manifest.audio });
          return manifest;
        })
        .catch((err) => {
          this.manifestPromise = null;
          spriteLog('erro no manifesto', err instanceof Error ? err.message : err);
          throw err;
        });
    }
    return this.manifestPromise;
  }

  private resolveAudioUrl(audioPath: string): string {
    const manifestUrl = new URL(this.manifestUrl, window.location.href);
    return new URL(audioPath, manifestUrl).toString();
  }

  private getAudioContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new AudioContext();
    }
    return this.audioContext;
  }

  private loadAudioBuffer(): Promise<AudioBuffer> {
    if (!this.audioBufferPromise) {
      this.audioBufferPromise = this.loadManifest()
        .then(async (manifest) => {
          const audioUrl = this.resolveAudioUrl(manifest.audio);
          spriteLog('baixando MP3', audioUrl);
          const response = await fetch(audioUrl);
          if (!response.ok) {
            throw new Error(`HTTP ${response.status} ao carregar MP3 do sprite.`);
          }
          const bytes = await response.arrayBuffer();
          spriteLog('MP3 baixado', `${(bytes.byteLength / 1024).toFixed(0)} KiB, decodificando…`);
          const context = this.getAudioContext();
          const buffer = await context.decodeAudioData(bytes);
          spriteLog('MP3 decodificado', `${buffer.duration.toFixed(1)}s @ ${buffer.sampleRate}Hz`);
          return buffer;
        })
        .catch((err) => {
          this.audioBufferPromise = null;
          spriteLog('erro no MP3', err instanceof Error ? err.message : err);
          throw err;
        });
    }
    return this.audioBufferPromise;
  }

  public async playWord(word: string): Promise<number> {
    const [manifest, audioBuffer] = await Promise.all([
      this.loadManifest(),
      this.loadAudioBuffer(),
    ]);
    const segment = getSpriteClipSegment(manifest, word);
    const context = this.getAudioContext();
    spriteLog('tocando', { word, inicio: segment.start, duracao: segment.duration, contextState: context.state });
    if (context.state === 'suspended') {
      await context.resume();
      spriteLog('contexto retomado', context.state);
    }

    this.stop();
    const source = context.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(context.destination);
    source.start(0, segment.start, segment.duration);
    this.activeSource = source;
    source.onended = () => {
      if (this.activeSource === source) {
        this.activeSource = null;
      }
      spriteLog('fim do trecho', word);
    };
    return segment.duration;
  }

  public stop(): void {
    if (!this.activeSource) return;
    try {
      this.activeSource.onended = null;
      this.activeSource.stop();
    } catch {
      // noop
    }
    this.activeSource = null;
  }
}
