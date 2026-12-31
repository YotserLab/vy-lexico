import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Loader2,
  Plus,
  Search,
  Volume2,
} from 'lucide-react';
import { IDictionaryCatalog, normalizeText } from '../data/dictionaryCatalog';
import {
  DOMAIN_TAGS,
  DOMAIN_TAG_LABELS,
} from '../data/tags/domainTags';
import { ImportanceSelector } from './ImportanceSelector';
import { WordEnrichment, WordSynonyms } from './WordEnrichment';
import {
  DIFFICULTY_CEFR,
  DIFFICULTY_LABELS,
  DictionaryEntry,
  DifficultyLevel,
  DomainTagId,
  DEFAULT_WORD_IMPORTANCE,
  PartOfSpeech,
  POS_LABELS,
  WordImportanceLevel,
  WordMemoryRecord,
} from '../domain/types';
import { useSpeechPlayback } from '../hooks/useSpeechPlayback';
import { useWordEnrichment } from '../hooks/useWordEnrichment';
import { useWordSynonyms } from '../hooks/useWordSynonyms';
import { formatRelativeDuePt } from '../services/dateUtils';
import { getPortuguesePronunciation } from '../services/pronunciationService';
import { ISpacedRepetitionStrategy } from '../services/spacedRepetitionStrategy';
import { speechService } from '../services/speechService';

interface DictionaryViewProps {
  readonly catalog: IDictionaryCatalog;
  readonly records: Record<string, WordMemoryRecord>;
  readonly queuedWordIds: readonly string[];
  readonly reviewLaterCount: number;
  readonly strategy: ISpacedRepetitionStrategy;
  readonly todayIso: string;
  readonly onQueueWord: (wordId: string) => void;
  readonly onRemoveQueuedWord: (wordId: string) => void;
  readonly onToggleLearned: (wordId: string) => void;
  readonly onToggleReviewLater: (wordId: string, deferDays?: number) => void;
  readonly onStudyReviewLater: () => void;
  readonly onGoToStudy: () => void;
  readonly importanceByWordId: Record<string, WordImportanceLevel>;
  readonly onSetWordImportance: (wordId: string, importance: WordImportanceLevel) => void;
}

// LEX-R06: paginação de 50 em 50 com contagem de resultados
const PAGE_SIZE = 50;

const STATUS_META = {
  new: {
    label: 'Não estudada',
    filterLabel: 'Não estudadas',
    icon: Circle,
    badgeClass: 'border-slate-200 bg-slate-50 text-slate-400',
  },
  review_later: {
    label: 'Revisar depois',
    filterLabel: 'Revisar depois',
    icon: Bookmark,
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  weekly: {
    label: 'Ciclo semanal',
    filterLabel: 'Ciclo semanal',
    icon: Clock,
    badgeClass: 'border-[#0F4C81]/20 bg-[#0F4C81]/5 text-[#0F4C81]',
  },
  monthly: {
    label: 'Revisão mensal',
    filterLabel: 'Revisão mensal',
    icon: Calendar,
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  mastered: {
    label: 'Aprendida / fixada',
    filterLabel: 'Aprendidas / fixadas',
    icon: CheckCircle2,
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
} as const;

type DictionaryStatusValue = keyof typeof STATUS_META;

const POS_OPTIONS = Object.keys(POS_LABELS) as PartOfSpeech[];
const STATUS_OPTIONS = Object.keys(STATUS_META) as DictionaryStatusValue[];

// ENR-R03/ENR-R07: a linha expandida carrega o nível da entrada sob demanda
const EntryEnrichmentRow: React.FC<{ entry: DictionaryEntry }> = ({ entry }) => {
  const enrichment = useWordEnrichment(entry);
  const synonyms = useWordSynonyms(entry);
  // ENR-R11: sinônimos aparecem na seção de enriquecimento ou sozinhos
  if (!enrichment && (!synonyms || synonyms.length === 0)) return null;
  if (!enrichment) return <WordSynonyms key={entry.id} synonyms={synonyms!} />;
  return (
    <WordEnrichment
      key={enrichment.wordId}
      enrichment={enrichment}
      synonyms={synonyms}
    />
  );
};

export const DictionaryView: React.FC<DictionaryViewProps> = ({
  catalog,
  records,
  queuedWordIds,
  reviewLaterCount,
  strategy,
  todayIso,
  onQueueWord,
  onRemoveQueuedWord,
  onToggleLearned,
  onToggleReviewLater,
  onStudyReviewLater,
  onGoToStudy,
  importanceByWordId,
  onSetWordImportance,
}) => {
  // LEX-R14: /dicionario?busca=<termo> inicializa a busca a partir da URL
  const [searchQuery, setSearchQuery] = useState(
    () =>
      new URLSearchParams(window.location.search).get('busca') ?? '',
  );
  const [levelFilter, setLevelFilter] = useState<DifficultyLevel | 'all'>('all');
  // TAG-R04: filtro local por domínio; 'all' não restringe a listagem
  const [domainFilter, setDomainFilter] = useState<DomainTagId | 'all'>('all');
  const [posFilters, setPosFilters] = useState<PartOfSpeech[]>([]);
  const [statusFilters, setStatusFilters] = useState<DictionaryStatusValue[]>([]);
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { speak: speakWithLoading, isLoading: isSpeechLoading } = useSpeechPlayback();

  const queuedSet = useMemo(() => new Set(queuedWordIds), [queuedWordIds]);

  // LEX-R05: busca normalizada em en/pt combinada com filtros de nível, pos e status
  const filteredEntries = useMemo(() => {
    const query = normalizeText(searchQuery);
    const source =
      levelFilter === 'all' ? catalog.all : catalog.getByLevel(levelFilter);

    return source.filter((entry) => {
      // TAG-R04: filtro de domínio compõe com busca textual, nível, classe e status
      if (domainFilter !== 'all' && !entry.tags?.includes(domainFilter)) {
        return false;
      }

      // LEX-R05: filtro de classe retém a entrada quando qualquer pos selecionada corresponde
      if (
        posFilters.length > 0 &&
        !entry.pos.some((pos) => posFilters.includes(pos))
      ) {
        return false;
      }

      if (statusFilters.length > 0) {
        const record = records[entry.id] ?? null;
        const entryStatus: DictionaryStatusValue =
          record?.manualStatus === 'review_later'
            ? 'review_later'
            : strategy.classifyPhase(record);
        if (!statusFilters.includes(entryStatus)) return false;
      }

      if (!query) return true;
      return (
        entry.en.includes(query) || normalizeText(entry.pt).includes(query)
      );
    });
  }, [catalog, domainFilter, levelFilter, posFilters, records, searchQuery, statusFilters, strategy]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const visibleEntries = filteredEntries.slice(pageStart, pageStart + PAGE_SIZE);

  const handleResetFilters = () => {
    setSearchQuery('');
    setLevelFilter('all');
    setDomainFilter('all');
    setPosFilters([]);
    setStatusFilters([]);
    setPage(1);
  };

  const togglePosFilter = (pos: PartOfSpeech) => {
    setPosFilters((current) =>
      current.includes(pos)
        ? current.filter((value) => value !== pos)
        : [...current, pos],
    );
    setPage(1);
  };

  const toggleStatusFilter = (status: DictionaryStatusValue) => {
    setStatusFilters((current) =>
      current.includes(status)
        ? current.filter((value) => value !== status)
        : [...current, status],
    );
    setPage(1);
  };

  const handleStudyBookmarked = () => {
    onStudyReviewLater();
    onGoToStudy();
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Dicionário Inglês–Português
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {catalog.stats.total.toLocaleString('pt-BR')}
            </span>{' '}
            palavras em 3 níveis · Marque termos como aprendidos ou salve para revisar
            depois.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {reviewLaterCount > 0 && (
            <button
              type="button"
              onClick={handleStudyBookmarked}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50/70 px-3.5 text-xs font-medium text-amber-900 whitespace-nowrap transition-colors hover:bg-amber-50"
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              Revisar marcadas ({reviewLaterCount})
            </button>
          )}
          {queuedWordIds.length > 0 && (
            <button
              type="button"
              onClick={onGoToStudy}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#0F4C81] px-4 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0B3B66]"
            >
              Estudar fila ({queuedWordIds.length})
            </button>
          )}
        </div>
      </div>

      {/* Barra de busca e filtros */}
      <div className="mb-8 flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar palavra em inglês ou tradução em português..."
              aria-label="Buscar no dicionário"
              className="h-11 w-full rounded-lg border border-slate-300 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F4C81] focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filtrar por nível de dificuldade"
            className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto"
          >
            {(
              [
                { id: 'all', label: `Todos (${catalog.stats.total})` },
                { id: 'basic', label: `Básico (${catalog.stats.byLevel.basic})` },
                {
                  id: 'intermediate',
                  label: `Intermediário (${catalog.stats.byLevel.intermediate})`,
                },
                {
                  id: 'advanced',
                  label: `Avançado (${catalog.stats.byLevel.advanced})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setLevelFilter(opt.id);
                  setPage(1);
                }}
                className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  levelFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* TAG-R04: filtro por domínio combinável com busca, nível, classe e status */}
          <select
            value={domainFilter}
            onChange={(e) => {
              setDomainFilter(e.target.value as DomainTagId | 'all');
              setPage(1);
            }}
            aria-label="Filtrar por domínio"
            className="h-11 w-fit rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#0F4C81] focus:outline-none"
          >
            <option value="all">Todos os domínios</option>
            {DOMAIN_TAGS.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.label}
              </option>
            ))}
          </select>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div>
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Classe
              </span>
              <div
                role="group"
                aria-label="Filtrar por classe gramatical"
                className="mt-2 flex flex-wrap gap-1.5"
              >
                {POS_OPTIONS.map((pos) => {
                  const selected = posFilters.includes(pos);
                  return (
                    <button
                      key={pos}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => togglePosFilter(pos)}
                      className={`inline-flex h-8 cursor-pointer items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                        selected
                          ? 'border-[#0F4C81] bg-[#0F4C81]/5 text-[#0F4C81]'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                      }`}
                    >
                      {POS_LABELS[pos]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Status
              </span>
              <div
                role="group"
                aria-label="Filtrar por status de estudo"
                className="mt-2 flex flex-wrap gap-1.5"
              >
                {STATUS_OPTIONS.map((status) => {
                  const meta = STATUS_META[status];
                  const StatusIcon = meta.icon;
                  const selected = statusFilters.includes(status);
                  return (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleStatusFilter(status)}
                      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                        selected
                          ? 'border-[#0F4C81] bg-[#0F4C81]/5 text-[#0F4C81]'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                      }`}
                    >
                      <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      {meta.filterLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              {(searchQuery ||
                levelFilter !== 'all' ||
                domainFilter !== 'all' ||
                posFilters.length > 0 ||
                statusFilters.length > 0) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="cursor-pointer text-xs font-medium text-[#0F4C81] hover:underline"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            <p className="font-mono text-xs tabular-nums text-slate-500">
              {filteredEntries.length.toLocaleString('pt-BR')}{' '}
              {filteredEntries.length === 1 ? 'resultado' : 'resultados'}
            </p>
          </div>
        </div>
      </div>

      {/* Tabela de vocabulário */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {visibleEntries.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-900">
              Nenhuma palavra encontrada com esses critérios.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tente limpar a busca ou selecionar outro filtro.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Mostrar todas as palavras
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="responsive-table w-full border-collapse text-left lg:min-w-[1040px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pr-3 pl-5 sm:min-w-[220px]">Inglês</th>
                  <th className="px-3 py-3">Português</th>
                  <th className="hidden px-3 py-3 lg:table-cell">
                    Nível · Classe
                  </th>
                  <th className="hidden px-3 py-3 sm:table-cell">Status</th>
                  <th className="px-3 py-3">Importância</th>
                  <th className="py-3 pr-5 pl-3 text-right sm:w-[220px]">Ações</th>
                </tr>
              </thead>
              <tbody className="sm:divide-y sm:divide-slate-100 text-sm">
                {visibleEntries.map((entry) => {
                  const record = records[entry.id] ?? null;
                  const phase = strategy.classifyPhase(record);
                  const isQueued = queuedSet.has(entry.id);
                  const isLearned = record?.manualStatus === 'learned';
                  const isReviewLater = record?.manualStatus === 'review_later';
                  const statusMeta = isReviewLater ? STATUS_META.review_later : STATUS_META[phase];
                  const statusLabel = isLearned ? 'Aprendida' : statusMeta.label;
                  const StatusIcon = statusMeta.icon;

                  return (
                    <React.Fragment key={entry.id}>
                    <tr
                      className="transition-colors duration-100 hover:bg-slate-50/70"
                    >
                      <td data-label="Inglês" className="py-3.5 pr-3 pl-5 sm:min-w-[220px]">
                        <div className="flex min-w-0 items-center gap-2">
                          {speechService.isSupported && (
                            <button
                              type="button"
                              onClick={() => speakWithLoading(entry.id, entry.en)}
                              aria-label={`Ouvir ${entry.en}`}
                              aria-busy={isSpeechLoading(entry.id)}
                              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#0F4C81]"
                            >
                              {isSpeechLoading(entry.id) ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              ) : (
                                <Volume2 className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                          )}
                          <div>
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <span className="font-display text-base font-medium whitespace-nowrap text-slate-900">
                                {entry.en}
                              </span>
                              <span className="font-mono text-xs whitespace-nowrap text-[#0F4C81]/80">
                                /{getPortuguesePronunciation(entry.en)}/
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 lg:hidden">
                              {DIFFICULTY_LABELS[entry.level]} ·{' '}
                              {entry.pos.map((p) => POS_LABELS[p]).join(', ')}
                              {entry.tags && entry.tags.length > 0 && (
                                <>
                                  {' · '}
                                  {entry.tags
                                    .map((t) => DOMAIN_TAG_LABELS[t])
                                    .join(', ')}
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td data-label="Português" className="px-3 py-3.5 text-slate-700 [overflow-wrap:anywhere]">{entry.pt}</td>

                      <td data-label="Nível" className="hidden px-3 py-3.5 text-xs text-slate-500 lg:table-cell whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            entry.level === 'basic'
                              ? 'text-emerald-700'
                              : entry.level === 'intermediate'
                                ? 'text-[#0F4C81]'
                                : 'text-amber-700'
                          }`}
                        >
                          {DIFFICULTY_LABELS[entry.level]} (
                          {DIFFICULTY_CEFR[entry.level]})
                        </span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span>{entry.pos.map((p) => POS_LABELS[p]).join(', ')}</span>
                        {entry.tags && entry.tags.length > 0 && (
                          <>
                            <span
                              className="mx-1.5 text-slate-300"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                            <span className="text-[#0F4C81]">
                              {entry.tags
                                .map((t) => DOMAIN_TAG_LABELS[t])
                                .join(', ')}
                            </span>
                          </>
                        )}
                      </td>

                      <td data-label="Status" className="hidden px-3 py-3.5 text-xs sm:table-cell whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            role="img"
                            aria-label={statusLabel}
                            title={statusLabel}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border ${statusMeta.badgeClass}`}
                          >
                            <StatusIcon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          {record && !isLearned && (
                            <span className="text-slate-400">
                              {formatRelativeDuePt(record.nextReviewDate, todayIso)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td data-label="Importância" className="px-3 py-3.5 whitespace-nowrap">
                        <ImportanceSelector
                          compact
                          value={importanceByWordId[entry.id] ?? DEFAULT_WORD_IMPORTANCE}
                          onChange={(importance) => onSetWordImportance(entry.id, importance)}
                        />
                      </td>

                      <td data-label="Ações" className="py-3.5 pr-5 pl-3 text-right sm:w-[220px]">
                        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:max-w-[220px]">
                          {/* ENR-R03: enriquecimento sob demanda — o botão aparece para toda entrada; a seção só renderiza se houver dados */}
                          <button
                              type="button"
                              onClick={() =>
                                setExpandedId(expandedId === entry.id ? null : entry.id)
                              }
                              title={
                                expandedId === entry.id
                                  ? 'Ocultar definição e frases'
                                  : 'Ver definição e frases de exemplo'
                              }
                              aria-expanded={expandedId === entry.id}
                              aria-label={`Definição e frases de exemplo de ${entry.en}`}
                              className={`inline-flex h-10 cursor-pointer sm:h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                                expandedId === entry.id
                                  ? 'border-[#0F4C81]/30 bg-[#0F4C81]/5 text-[#0F4C81] hover:bg-[#0F4C81]/10'
                                  : 'border-slate-200 text-slate-600 hover:border-[#0F4C81] hover:text-[#0F4C81]'
                              }`}
                            >
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleLearned(entry.id)}
                            title={
                              isLearned
                                ? 'Remover marcação de aprendida'
                                : 'Marcar como aprendida'
                            }
                            className={`inline-flex h-10 cursor-pointer sm:h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                              isLearned
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/70'
                                : 'border-slate-200 text-slate-600 hover:border-emerald-500 hover:text-emerald-700'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">Aprendido</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleReviewLater(entry.id, 1)}
                            title={
                              isReviewLater
                                ? 'Remover de revisar depois'
                                : 'Marcar para revisar depois'
                            }
                            className={`inline-flex h-10 cursor-pointer sm:h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                              isReviewLater
                                ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100/70'
                                : 'border-slate-200 text-slate-600 hover:border-amber-500 hover:text-amber-700'
                            }`}
                          >
                            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden md:inline">Revisar depois</span>
                          </button>

                          {!isLearned && (
                            <button
                              type="button"
                              onClick={() =>
                                isQueued
                                  ? onRemoveQueuedWord(entry.id)
                                  : onQueueWord(entry.id)
                              }
                              title={
                                isQueued
                                  ? 'Remover da sessão de hoje'
                                  : 'Adicionar à sessão de hoje'
                              }
                              className={`inline-flex h-10 cursor-pointer sm:h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                                isQueued
                                  ? 'border-[#0F4C81]/30 bg-[#0F4C81]/5 text-[#0F4C81] hover:bg-[#0F4C81]/10'
                                  : 'border-slate-200 text-slate-600 hover:border-[#0F4C81] hover:text-[#0F4C81]'
                              }`}
                            >
                              {isQueued ? (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span className="hidden xl:inline">
                                {isQueued ? 'Na fila' : 'Hoje'}
                              </span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {/* ENR-R03: seção de enriquecimento sob demanda na listagem */}
                    {expandedId === entry.id && (
                      <tr className="bg-slate-50/50">
                        <td colSpan={6} className="px-5 pb-4 pt-1">
                          <EntryEnrichmentRow entry={entry} />
                        </td>
                      </tr>
                    )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filteredEntries.length > PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-5 py-4 text-xs text-slate-600">
            <span className="font-mono tabular-nums">
              {pageStart + 1}–
              {Math.min(pageStart + PAGE_SIZE, filteredEntries.length)} de{' '}
              {filteredEntries.length.toLocaleString('pt-BR')}
            </span>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-10 cursor-pointer sm:h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Anterior
              </button>
              <span className="font-mono tabular-nums px-1 text-slate-500">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex h-10 cursor-pointer sm:h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Próxima
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
