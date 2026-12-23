import type { DictionaryEntry, DifficultyLevel } from '../domain/types';
import {
  DICTIONARY_LEVEL_SLUGS,
  indexLetterFor,
  NON_ALPHA_LETTER,
} from './seoRoutes';

/**
 * Índice lexical por nível e por letra — SEO-R03/SEO-R04.
 *
 * As páginas /dicionario/<nivel> e /dicionario/indice/<letra> derivam do mesmo
 * dictionaryCatalog; não existem páginas por palavra (cobertura via índices).
 */

export interface DictionaryLetterGroup {
  readonly level: DifficultyLevel;
  readonly levelLabel: string;
  readonly entries: readonly DictionaryEntry[];
}

// SEO-R04: entradas da letra agrupadas por nível na ordem básico→avançado
export function entriesForLetter(
  entries: readonly DictionaryEntry[],
  letter: string,
): readonly DictionaryLetterGroup[] {
  const normalized = letter.toLowerCase();
  return DICTIONARY_LEVEL_SLUGS.map(({ level, label }) => ({
    level,
    levelLabel: label,
    entries: entries.filter(
      (entry) =>
        entry.level === level && indexLetterFor(entry.en) === normalized,
    ),
  })).filter((group) => group.entries.length > 0);
}

export interface DictionaryLevelGroup {
  readonly letter: string;
  readonly entries: readonly DictionaryEntry[];
}

// SEO-R03: página de nível lista as entradas agrupadas por letra do índice
export function lettersForLevel(
  entries: readonly DictionaryEntry[],
): readonly DictionaryLevelGroup[] {
  const byLetter = new Map<string, DictionaryEntry[]>();
  for (const entry of entries) {
    const letter = indexLetterFor(entry.en);
    const bucket = byLetter.get(letter) ?? [];
    bucket.push(entry);
    byLetter.set(letter, bucket);
  }
  return [...byLetter.entries()]
    .map(([letter, groupEntries]): DictionaryLevelGroup => {
      const sorted = [...groupEntries].sort((a, b) =>
        a.en.localeCompare(b.en),
      );
      return { letter, entries: sorted };
    })
    .sort((a, b) => {
      if (a.letter === NON_ALPHA_LETTER) return 1;
      if (b.letter === NON_ALPHA_LETTER) return -1;
      return a.letter.localeCompare(b.letter);
    });
}

// SEO-R04: letras do índice com pelo menos uma entrada (as demais não geram página)
export function availableIndexLetters(
  entries: readonly DictionaryEntry[],
): readonly string[] {
  const letters = new Set(entries.map((entry) => indexLetterFor(entry.en)));
  return [...letters].sort((a, b) => {
    if (a === NON_ALPHA_LETTER) return 1;
    if (b === NON_ALPHA_LETTER) return -1;
    return a.localeCompare(b);
  });
}
