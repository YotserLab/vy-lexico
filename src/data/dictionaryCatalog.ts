import { DictionaryEntry, DifficultyLevel, PartOfSpeech } from '../domain/types';
import { BASIC_LEXICON_RAW } from './lexicon/basic';
import { BASIC_LEXICON_EXPANSION_RAW } from './lexicon/basicExpansion';
import { INTERMEDIATE_LEXICON_RAW } from './lexicon/intermediate';
import { INTERMEDIATE_LEXICON_EXPANSION_RAW } from './lexicon/intermediateExpansion';
import { ADVANCED_LEXICON_RAW } from './lexicon/advanced';
import { ADVANCED_LEXICON_EXPANSION_RAW } from './lexicon/advancedExpansion';
import { BASIC_COMMON_VOCABULARY_RAW } from './lexicon/basicCommonVocabulary';
import { INTERMEDIATE_COMMON_VOCABULARY_RAW } from './lexicon/intermediateCommonVocabulary';
import { ADVANCED_COMMON_VOCABULARY_RAW } from './lexicon/advancedCommonVocabulary';

const VALID_POS = new Set<PartOfSpeech>([
  'n',
  'v',
  'adj',
  'adv',
  'prep',
  'conj',
  'pron',
  'int',
  'det',
  'num',
]);

// LEX-R02: id/en minúsculos únicos, duplicadas descartadas; LEX-R03: linhas inválidas ignoradas, pos inválida vira 'n'
function parseRawLexicon(
  raw: string,
  level: DifficultyLevel,
  seenWords: Set<string>,
): DictionaryEntry[] {
  const entries: DictionaryEntry[] = [];
  const lines = raw.split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const parts = line.split('|');
    if (parts.length < 3) continue;

    const en = parts[0].trim();
    const id = en.toLowerCase();
    const pt = parts[1].trim();
    const posCandidate = parts[2].trim() as PartOfSpeech;
    const pos: PartOfSpeech = VALID_POS.has(posCandidate) ? posCandidate : 'n';

    if (!en || !pt || seenWords.has(id)) continue;
    seenWords.add(id);

    entries.push({
      id,
      en,
      pt,
      pos,
      level,
    });
  }

  return entries;
}

export interface DictionaryCatalogStats {
  readonly total: number;
  readonly byLevel: Record<DifficultyLevel, number>;
}

export interface IDictionaryCatalog {
  readonly all: readonly DictionaryEntry[];
  readonly stats: DictionaryCatalogStats;
  getById(id: string): DictionaryEntry | undefined;
  getByLevel(level: DifficultyLevel): readonly DictionaryEntry[];
}

// LEX-R01: catálogo de 8.311 entradas em 3 níveis; LEX-R04: ordenação alfabética por nível
class InMemoryDictionaryCatalog implements IDictionaryCatalog {
  public readonly all: readonly DictionaryEntry[];
  public readonly stats: DictionaryCatalogStats;
  private readonly indexById: Map<string, DictionaryEntry>;
  private readonly groupedByLevel: Record<DifficultyLevel, readonly DictionaryEntry[]>;

  constructor() {
    const seen = new Set<string>();
    const basic = [
      ...parseRawLexicon(BASIC_LEXICON_RAW, 'basic', seen),
      ...parseRawLexicon(BASIC_LEXICON_EXPANSION_RAW, 'basic', seen),
      ...parseRawLexicon(BASIC_COMMON_VOCABULARY_RAW, 'basic', seen),
    ].sort((a, b) => a.en.localeCompare(b.en));

    const intermediate = [
      ...parseRawLexicon(INTERMEDIATE_LEXICON_RAW, 'intermediate', seen),
      ...parseRawLexicon(INTERMEDIATE_LEXICON_EXPANSION_RAW, 'intermediate', seen),
      ...parseRawLexicon(INTERMEDIATE_COMMON_VOCABULARY_RAW, 'intermediate', seen),
    ].sort((a, b) => a.en.localeCompare(b.en));

    const advanced = [
      ...parseRawLexicon(ADVANCED_LEXICON_RAW, 'advanced', seen),
      ...parseRawLexicon(ADVANCED_LEXICON_EXPANSION_RAW, 'advanced', seen),
      ...parseRawLexicon(ADVANCED_COMMON_VOCABULARY_RAW, 'advanced', seen),
    ].sort((a, b) => a.en.localeCompare(b.en));

    this.groupedByLevel = {
      basic,
      intermediate,
      advanced,
    };

    this.all = [...basic, ...intermediate, ...advanced];
    this.indexById = new Map(this.all.map((entry) => [entry.id, entry]));
    this.stats = {
      total: this.all.length,
      byLevel: {
        basic: basic.length,
        intermediate: intermediate.length,
        advanced: advanced.length,
      },
    };
  }

  public getById(id: string): DictionaryEntry | undefined {
    return this.indexById.get(id);
  }

  public getByLevel(level: DifficultyLevel): readonly DictionaryEntry[] {
    return this.groupedByLevel[level];
  }
}

export const dictionaryCatalog: IDictionaryCatalog = new InMemoryDictionaryCatalog();

// LEX-R05: normalização minúsculas sem acentos para busca
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}
