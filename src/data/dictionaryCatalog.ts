import { DictionaryEntry, DifficultyLevel, DomainTagId, PartOfSpeech, WordEnrichment, WordSynonym } from '../domain/types';
import { DOMAIN_TAGS_RAW, parseDomainTags } from './tags/domainTags';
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

// LEX-R02: id = en minúsculo ou id explícito do 4º campo; duplicadas descartadas; LEX-R03: linhas inválidas ignoradas, pos é lista validada com fallback ['n']
export function parseRawLexicon(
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
    const explicitId = parts[3]?.trim();
    const id = (explicitId || en).toLowerCase();
    const pt = parts[1].trim();
    const parsedPos = [
      ...new Set(
        parts[2]
          .split(',')
          .map((token) => token.trim())
          .filter((token): token is PartOfSpeech =>
            VALID_POS.has(token as PartOfSpeech),
          ),
      ),
    ];
    const pos: readonly PartOfSpeech[] = parsedPos.length > 0 ? parsedPos : ['n'];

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

// ENR-R01: id|definição|ex1|ex2|ex3; linhas sem 5 campos são ignoradas
export function parseRawEnrichment(raw: string): Map<string, WordEnrichment> {
  const map = new Map<string, WordEnrichment>();
  for (const rawLine of raw.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    const parts = line.split('|');
    if (parts.length < 5) continue;

    const [wordId, definition, ex1, ex2, ex3, pt1, pt2, pt3] = parts.map((part) =>
      part.trim(),
    );
    if (!wordId || !definition || !ex1 || !ex2 || !ex3) continue;

    const id = wordId.toLowerCase();
    // ENR-R01/ENR-R06: campos 6-8 são a tradução PT opcional das 3 frases
    const examplesPt =
      pt1 && pt2 && pt3 ? ([pt1, pt2, pt3] as const) : undefined;
    map.set(id, { wordId: id, definition, examples: [ex1, ex2, ex3], examplesPt });
  }
  return map;
}

// ENR-R08: id|sin1|sin2|sin3|pt1|pt2|pt3 (1 a 3 sinônimos, PTs alinhados por posição
// e opcionais); linhas sem sinônimo são ignoradas. Ids fora do catálogo nunca são
// consultados — ignorados por construção.
export function parseRawSynonyms(raw: string): Map<string, readonly WordSynonym[]> {
  const map = new Map<string, readonly WordSynonym[]>();
  for (const rawLine of raw.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    const parts = line.split('|').map((part) => part.trim());
    const id = (parts[0] ?? '').toLowerCase();
    if (!id) continue;

    const synonyms: WordSynonym[] = [];
    for (let i = 0; i < 3; i++) {
      const en = (parts[1 + i] ?? '').toLowerCase();
      if (!en) continue;
      const pt = parts[4 + i];
      synonyms.push(pt ? { en, pt } : { en });
    }
    if (synonyms.length === 0) continue;
    map.set(id, synonyms);
  }
  return map;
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
  getByDomain(domain: DomainTagId): readonly DictionaryEntry[];
}

// LEX-R01: catálogo de 8.312 entradas em 3 níveis; LEX-R04: ordenação alfabética por nível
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

    // ENR-R07: o enriquecimento não é mais unido aqui — os dados raw são
    // carregados assincronamente por nível via enrichmentLoader
    // TAG-R03: tags de domínio são unidas por wordId na construção (arquivo pequeno, sync)
    const tagsById = parseDomainTags(DOMAIN_TAGS_RAW);
    const withTags = (entries: DictionaryEntry[]): DictionaryEntry[] =>
      entries.map((entry) => {
        const tags = tagsById.get(entry.id);
        return tags ? { ...entry, tags } : entry;
      });
    this.all = withTags([...basic, ...intermediate, ...advanced]);
    this.groupedByLevel = {
      basic: this.all.filter((entry) => entry.level === 'basic'),
      intermediate: this.all.filter((entry) => entry.level === 'intermediate'),
      advanced: this.all.filter((entry) => entry.level === 'advanced'),
    };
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

  public getByDomain(domain: DomainTagId): readonly DictionaryEntry[] {
    return this.all.filter((entry) => entry.tags?.includes(domain));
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
