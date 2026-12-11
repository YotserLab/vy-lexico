import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

interface SpriteClip {
  readonly word: string;
  readonly start: number;
  readonly end: number;
}

interface SpriteManifest {
  readonly audio: string;
  readonly voice: string;
  readonly rate: string;
  readonly clips: readonly SpriteClip[];
}

interface BatchIndexEntry {
  readonly word: string;
  readonly level: string;
  readonly sprite: string;
  readonly audio: string;
  readonly start: number;
  readonly end: number;
}

interface BatchIndex {
  readonly voice: string;
  readonly rate: string;
  readonly chunkSize: number;
  readonly totalWords: number;
  readonly totalSprites: number;
  readonly entries: readonly BatchIndexEntry[];
}

const outDir = process.argv[2] ?? 'public/audio/sprites';
const expectedWords = Number(process.argv[3] ?? 7000);
const errors: string[] = [];
const warnings: string[] = [];

function fail(message: string): void {
  errors.push(message);
}

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, 'utf8')) as T;
}

function probeAudio(file: string): { duration: number; sampleRate: number; channels: number } {
  const output = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      file,
    ],
    { encoding: 'utf8' },
  );
  const parsed = JSON.parse(output) as {
    format?: { duration?: string };
    streams?: Array<{ sample_rate?: string; channels?: number; codec_name?: string }>;
  };
  const audioStream = parsed.streams?.find((stream) => stream.codec_name === 'mp3') ?? parsed.streams?.[0];
  return {
    duration: Number(parsed.format?.duration ?? 0),
    sampleRate: Number(audioStream?.sample_rate ?? 0),
    channels: Number(audioStream?.channels ?? 0),
  };
}

const indexPath = path.join(outDir, 'index.json');
let index: BatchIndex;
try {
  index = readJson<BatchIndex>(indexPath);
} catch (err) {
  console.error(`Não foi possível ler ${indexPath}: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
}

if (index.totalWords !== expectedWords) {
  fail(`index totalWords=${index.totalWords}, esperado ${expectedWords}`);
}
if (index.entries.length !== index.totalWords) {
  fail(`index entries=${index.entries.length}, totalWords=${index.totalWords}`);
}

const seen = new Set<string>();
const duplicates: string[] = [];
const levelCounts = new Map<string, number>();
const spritesInIndex = new Map<string, BatchIndexEntry[]>();
for (const entry of index.entries) {
  if (seen.has(entry.word)) duplicates.push(entry.word);
  seen.add(entry.word);
  levelCounts.set(entry.level, (levelCounts.get(entry.level) ?? 0) + 1);
  const list = spritesInIndex.get(entry.sprite) ?? [];
  list.push(entry);
  spritesInIndex.set(entry.sprite, list);
}
if (duplicates.length > 0) {
  fail(`palavras duplicadas no índice: ${duplicates.slice(0, 10).join(', ')}`);
}
if (spritesInIndex.size !== index.totalSprites) {
  fail(`index totalSprites=${index.totalSprites}, sprites distintos=${spritesInIndex.size}`);
}

let totalBytes = 0;
let probedDuration = 0;
for (const [sprite, entries] of [...spritesInIndex.entries()].sort()) {
  const baseName = `${outDir}/${sprite}`;
  const manifestPath = `${baseName}.json`;
  const audioPath = `${baseName}.mp3`;
  let manifest: SpriteManifest;
  try {
    manifest = readJson<SpriteManifest>(manifestPath);
  } catch (err) {
    fail(`${sprite}: manifesto ilegível: ${err instanceof Error ? err.message : err}`);
    continue;
  }
  if (manifest.audio !== `${sprite}.mp3`) {
    fail(`${sprite}: manifesto aponta para ${manifest.audio}`);
  }
  if (manifest.voice !== index.voice || manifest.rate !== index.rate) {
    fail(`${sprite}: voz/rate divergem do índice`);
  }
  if (manifest.clips.length !== entries.length) {
    fail(`${sprite}: manifesto tem ${manifest.clips.length} clips, índice tem ${entries.length}`);
  }
  let previousEnd = 0;
  for (const [position, clip] of manifest.clips.entries()) {
    const indexed = entries[position];
    if (!indexed || indexed.word !== clip.word) {
      fail(`${sprite}: clip ${position}=${clip.word} não corresponde ao índice`);
      continue;
    }
    if (clip.start < 0 || clip.end <= clip.start) {
      fail(`${sprite}: clip ${clip.word} tem tempo inválido`);
    }
    if (position > 0 && clip.start < previousEnd) {
      fail(`${sprite}: clip ${clip.word} sobrepõe anterior`);
    }
    if (indexed.start !== clip.start || indexed.end !== clip.end) {
      fail(`${sprite}: tempos de ${clip.word} divergem do índice`);
    }
    previousEnd = clip.end;
  }
  try {
    const audioInfo = statSync(audioPath);
    if (audioInfo.size === 0) fail(`${sprite}: mp3 vazio`);
    totalBytes += audioInfo.size;
    const probe = probeAudio(audioPath);
    probedDuration += probe.duration;
    if (probe.sampleRate !== 24000 || probe.channels !== 1) {
      warnings.push(`${sprite}: formato ${probe.sampleRate}Hz/${probe.channels}ch`);
    }
    const lastEnd = manifest.clips.at(-1)?.end ?? 0;
    if (lastEnd > probe.duration + 0.05) {
      fail(`${sprite}: último clip ${lastEnd.toFixed(3)} excede duração ${probe.duration.toFixed(3)}`);
    }
  } catch (err) {
    fail(`${sprite}: erro validando mp3: ${err instanceof Error ? err.message : err}`);
  }
}

const files = readdirSync(outDir);
const indexedFiles = new Set<string>(['index.json']);
for (const sprite of spritesInIndex.keys()) {
  indexedFiles.add(`${sprite}.json`);
  indexedFiles.add(`${sprite}.mp3`);
}
const orphans = files.filter((file) => !indexedFiles.has(file));
if (orphans.length > 0) {
  warnings.push(`arquivos fora do índice: ${orphans.slice(0, 10).join(', ')}`);
}

console.log(`sprites: ${spritesInIndex.size}`);
console.log(`palavras indexadas: ${index.entries.length}`);
console.log(`níveis: ${[...levelCounts.entries()].map(([level, count]) => `${level}=${count}`).join(', ')}`);
console.log(`áudio total: ${(totalBytes / 1024 / 1024).toFixed(1)} MiB, duração ${(probedDuration / 60).toFixed(1)} min`);
for (const warning of warnings) console.warn(`aviso: ${warning}`);
if (errors.length > 0) {
  console.error(`erros (${errors.length}):`);
  for (const error of errors.slice(0, 100)) console.error(`- ${error}`);
  process.exit(1);
}
console.log('validação OK');
