import type { DifficultyLevel, PartOfSpeech } from '../domain/types';
import { convertArpabetToPortuguese } from './arpabetPronunciation';
import { getPortuguesePronunciation } from './pronunciationService';

export interface PilotLexiconEntry {
  readonly en: string;
  readonly pos: readonly PartOfSpeech[];
  readonly level: DifficultyLevel;
}

export interface PronunciationPilotRow {
  readonly word: string;
  readonly pos: readonly PartOfSpeech[];
  readonly level: DifficultyLevel;
  readonly current: string;
  readonly cmu: string | null;
  readonly variants: readonly string[];
  readonly converted: string | null;
  readonly coverage: 'cmu' | 'missing';
  readonly conversionError: string | null;
  readonly riskScore: number;
}

const BENCHMARK_WORDS = new Set([
  'about',
  'beady',
  'cherry',
  'clearly',
  'close',
  'computer',
  'friendly',
  'present',
  'read',
  'record',
  'sleepy',
  'use',
]);


const POS_VARIANT_PATTERNS: Record<string, Partial<Record<PartOfSpeech, RegExp>>> = {
  abuse: { n: / S$/, v: / Z$/ },
  addict: { n: /^AE1 D IH2 K T$/, v: /^AH0 D IH1 K T$/ },
  close: { v: / Z$/ },
  present: { v: /^P (R IY0|ER0) Z EH1 N T$/ },
  record: {
    n: /^R EH1 K ER0 D$/,
    v: /K AO1 R D$/,
  },
  use: { v: / Z$/ },
};

export function selectCmuVariant(
  word: string,
  pos: PartOfSpeech,
  variants: readonly string[],
): string | null {
  if (variants.length === 0) return null;
  const pattern = POS_VARIANT_PATTERNS[word.toLowerCase()]?.[pos];
  if (!pattern) return variants[0];
  return variants.find((variant) => pattern.test(variant)) ?? variants[0];
}

export function parseCmuDict(raw: string): Map<string, string[]> {
  const entries = new Map<string, string[]>();
  for (const line of raw.split('\n')) {
    const trimmed = line.split('#', 1)[0].trim();
    if (!trimmed || trimmed.startsWith(';;;')) continue;
    const separator = trimmed.indexOf(' ');
    if (separator <= 0) continue;
    const rawWord = trimmed.slice(0, separator).toLowerCase();
    const pronunciation = trimmed.slice(separator + 1).trim();
    const baseWord = rawWord.replace(/\(\d+\)$/, '');
    if (!pronunciation) continue;
    const variants = entries.get(baseWord) ?? [];
    variants.push(pronunciation);
    entries.set(baseWord, variants);
  }
  return entries;
}

function scorePilotRow(input: {
  readonly level: DifficultyLevel;
  readonly coverage: 'cmu' | 'missing';
  readonly variantCount: number;
  readonly current: string;
  readonly converted: string | null;
  readonly conversionError: string | null;
}): number {
  let score = 0;
  if (input.coverage === 'missing') score += 100;
  if (input.variantCount > 1) score += 50;
  if (input.conversionError) score += 40;
  if (input.converted && input.current !== input.converted) score += 10;
  if (input.level === 'advanced') score += 2;
  if (input.level === 'intermediate') score += 1;
  return score;
}

export function buildPronunciationPilotRows(
  entries: readonly PilotLexiconEntry[],
  cmuDict: ReadonlyMap<string, readonly string[]>,
): PronunciationPilotRow[] {
  return entries.map((entry) => {
    const word = entry.en.trim().toLowerCase();
    const variants = cmuDict.get(word) ?? [];
    // LEX-R11: seleção de heterônimos usa a pos primária
    const cmu = selectCmuVariant(word, entry.pos[0], variants);
    let converted: string | null = null;
    let conversionError: string | null = null;
    if (cmu) {
      try {
        converted = convertArpabetToPortuguese(cmu);
      } catch (err) {
        conversionError = err instanceof Error ? err.message : String(err);
      }
    }
    const current = getPortuguesePronunciation(word);
    const coverage = cmu ? 'cmu' : 'missing';
    return {
      word,
      pos: entry.pos,
      level: entry.level,
      current,
      cmu,
      variants,
      converted,
      coverage,
      conversionError,
      riskScore: scorePilotRow({
        level: entry.level,
        coverage,
        variantCount: variants.length,
        current,
        converted,
        conversionError,
      }),
    };
  });
}

function sampleBalancedByLevel(
  rows: readonly PronunciationPilotRow[],
  count: number,
): PronunciationPilotRow[] {
  const levels: readonly DifficultyLevel[] = ['basic', 'intermediate', 'advanced'];
  const buckets = new Map<DifficultyLevel, PronunciationPilotRow[]>();
  for (const level of levels) {
    buckets.set(
      level,
      rows.filter((row) => row.level === level).sort((a, b) => a.word.localeCompare(b.word)),
    );
  }
  const selected: PronunciationPilotRow[] = [];
  let added = true;
  while (selected.length < count && added) {
    added = false;
    for (const level of levels) {
      if (selected.length >= count) break;
      const bucket = buckets.get(level);
      const next = bucket?.shift();
      if (next) {
        selected.push(next);
        added = true;
      }
    }
  }
  return selected;
}

export function selectPilotRows(
  rows: readonly PronunciationPilotRow[],
  count: number,
): PronunciationPilotRow[] {
  const used = new Set<string>();
  const selected: PronunciationPilotRow[] = [];
  for (const row of rows) {
    if (selected.length >= count) break;
    if (BENCHMARK_WORDS.has(row.word)) {
      used.add(row.word);
      selected.push(row);
    }
  }
  const choose = (
    predicate: (row: PronunciationPilotRow) => boolean,
    limit: number,
  ) => {
    if (limit <= 0) return;
    const candidates = rows.filter((row) => !used.has(row.word) && predicate(row));
    for (const row of sampleBalancedByLevel(candidates, limit)) {
      if (selected.length >= count) return;
      used.add(row.word);
      selected.push(row);
    }
  };

  choose((row) => row.coverage === 'missing', Math.floor(count * 0.3));
  choose((row) => row.variants.length > 1, Math.floor(count * 0.25));
  choose(
    (row) =>
      row.coverage === 'cmu' &&
      row.variants.length === 1 &&
      row.converted !== null &&
      row.current !== row.converted,
    Math.floor(count * 0.25),
  );
  choose(
    (row) =>
      row.coverage === 'cmu' &&
      row.variants.length === 1 &&
      row.converted !== null &&
      row.current === row.converted,
    count - selected.length,
  );

  const remaining = rows
    .filter((row) => !used.has(row.word))
    .sort((a, b) => {
      if (b.riskScore !== a.riskScore) return b.riskScore - a.riskScore;
      return a.word.localeCompare(b.word);
    });
  for (const row of remaining) {
    if (selected.length >= count) break;
    selected.push(row);
  }
  return selected.slice(0, count);
}
