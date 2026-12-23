import React, { useMemo } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import type { IDictionaryCatalog } from '../data/dictionaryCatalog';
import {
  availableIndexLetters,
  entriesForLetter,
  lettersForLevel,
} from '../data/dictionaryIndex';
import {
  DICTIONARY_LEVEL_SLUGS,
  levelSlugFor,
  NON_ALPHA_LETTER,
} from '../data/seoRoutes';
import type { DictionaryLevelSlug } from '../data/seoRoutes';

interface DictionaryIndexViewProps {
  readonly letter: string | null;
  readonly levelSlug: string | null;
  readonly catalog: IDictionaryCatalog;
  readonly onOpenSearch: (term: string) => void;
  readonly onOpenDictionary: () => void;
  readonly onOpenLetter: (letter: string) => void;
  readonly onOpenLevel: (slug: string) => void;
}

function letterChipLabel(letter: string): string {
  return letter === NON_ALPHA_LETTER ? '0–9' : letter.toUpperCase();
}

function EntryRow({
  en,
  pt,
  onOpenSearch,
}: {
  readonly en: string;
  readonly pt: string;
  readonly onOpenSearch: (term: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpenSearch(en)}
        title={`Buscar "${en}" no dicionário`}
        className="flex w-full cursor-pointer items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
      >
        <span className="text-sm font-medium text-slate-900">{en}</span>
        <span className="text-xs text-slate-500">{pt}</span>
      </button>
    </li>
  );
}

// SEO-R03/SEO-R04: páginas públicas de nível e de índice por letra derivadas do catálogo
export const DictionaryIndexView: React.FC<DictionaryIndexViewProps> = ({
  letter,
  levelSlug,
  catalog,
  onOpenSearch,
  onOpenDictionary,
  onOpenLetter,
  onOpenLevel,
}) => {
  const letters = useMemo(
    () => availableIndexLetters(catalog.all),
    [catalog],
  );
  const letterGroups = useMemo(
    () => (letter ? entriesForLetter(catalog.all, letter) : null),
    [catalog, letter],
  );
  const levelInfo: DictionaryLevelSlug | undefined = levelSlug
    ? levelSlugFor(levelSlug)
    : undefined;
  const levelGroups = useMemo(
    () =>
      levelInfo
        ? lettersForLevel(catalog.getByLevel(levelInfo.level))
        : null,
    [catalog, levelInfo],
  );

  const heading = letter
    ? letter === NON_ALPHA_LETTER
      ? 'Palavras fora de A–Z'
      : `Palavras com a letra ${letter.toUpperCase()}`
    : `Nível ${levelInfo?.label.toLowerCase() ?? ''}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onOpenDictionary}
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Dicionário
      </button>

      <h1 className="font-display mt-4 text-3xl font-semibold text-slate-950">
        {heading}
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        Toque em uma palavra para abrir a busca completa no dicionário.
      </p>

      <nav aria-label="Níveis" className="mt-6 flex flex-wrap gap-2">
        {DICTIONARY_LEVEL_SLUGS.map(({ slug, label }) => (
          <button
            key={slug}
            type="button"
            onClick={() => onOpenLevel(slug)}
            className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] ${
              levelSlug === slug
                ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                : 'border-slate-200 text-slate-600 hover:border-[#0F4C81] hover:text-[#0F4C81]'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <nav
        aria-label="Índice por letra"
        className="mt-3 flex flex-wrap gap-1.5"
      >
        {letters.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onOpenLetter(item)}
            className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-md border px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] ${
              letter === item
                ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                : 'border-slate-200 text-slate-600 hover:border-[#0F4C81] hover:text-[#0F4C81]'
            }`}
          >
            {letterChipLabel(item)}
          </button>
        ))}
      </nav>

      {letterGroups && (
        <div className="mt-8 space-y-8">
          {letterGroups.map((group) => (
            <section key={group.level}>
              <h2 className="text-sm font-semibold tracking-wide text-slate-700 uppercase">
                {group.levelLabel}
                <span className="ml-2 font-normal text-slate-400">
                  {group.entries.length} palavras
                </span>
              </h2>
              <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-2 py-1">
                {group.entries.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    en={entry.en}
                    pt={entry.pt}
                    onOpenSearch={onOpenSearch}
                  />
                ))}
              </ul>
            </section>
          ))}
          {letterGroups.length === 0 && (
            <p className="text-sm text-slate-500">
              Nenhuma entrada nesta letra.
            </p>
          )}
        </div>
      )}

      {levelGroups && (
        <div className="mt-8 space-y-8">
          {levelGroups.map((group) => (
            <section key={group.letter}>
              <h2 className="text-sm font-semibold tracking-wide text-slate-700 uppercase">
                {letterChipLabel(group.letter)}
                <span className="ml-2 font-normal text-slate-400">
                  {group.entries.length} palavras
                </span>
                <button
                  type="button"
                  onClick={() => onOpenLetter(group.letter)}
                  className="ml-3 inline-flex cursor-pointer items-center gap-1 text-xs font-medium normal-case text-[#0F4C81] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
                >
                  <Search className="h-3 w-3" aria-hidden="true" />
                  ver índice da letra
                </button>
              </h2>
              <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-2 py-1">
                {group.entries.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    en={entry.en}
                    pt={entry.pt}
                    onOpenSearch={onOpenSearch}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
