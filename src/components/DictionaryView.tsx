import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Volume2,
} from 'lucide-react';
import { IDictionaryCatalog, normalizeText } from '../data/dictionaryCatalog';
import { ImportanceSelector } from './ImportanceSelector';
import { WordEnrichment } from './WordEnrichment';
import {
  DIFFICULTY_CEFR,
  DIFFICULTY_LABELS,
  DifficultyLevel,
  DEFAULT_WORD_IMPORTANCE,
  PartOfSpeech,
  POS_LABELS,
  RetentionPhase,
  WordImportanceLevel,
  WordMemoryRecord,
} from '../domain/types';
import { formatRelativeDuePt } from '../services/dateUtils';
import { getPortuguesePronunciation } from '../services/pronunciationService';
import { ISpacedRepetitionStrategy } from '../services/spacedRepetitionStrategy';
import { speechService } from '../services/speechService';

type DictionaryStatusFilter = RetentionPhase | 'all' | 'review_later';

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

const PHASE_LABEL_PT: Record<RetentionPhase, string> = {
  new: 'Não estudada',
  weekly: 'Ciclo semanal',
  monthly: 'Revisão mensal',
  mastered: 'Aprendida',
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
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<DifficultyLevel | 'all'>('all');
  const [posFilter, setPosFilter] = useState<PartOfSpeech | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<DictionaryStatusFilter>('all');
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const queuedSet = useMemo(() => new Set(queuedWordIds), [queuedWordIds]);

  // LEX-R05: busca normalizada em en/pt combinada com filtros de nível, pos e status
  const filteredEntries = useMemo(() => {
    const query = normalizeText(searchQuery);
    const source =
      levelFilter === 'all' ? catalog.all : catalog.getByLevel(levelFilter);

    return source.filter((entry) => {
      // LEX-R05: filtro de classe retém a entrada quando qualquer pos corresponde
      if (posFilter !== 'all' && !entry.pos.includes(posFilter)) return false;

      if (statusFilter !== 'all') {
        const record = records[entry.id] ?? null;
        if (statusFilter === 'review_later') {
          if (record?.manualStatus !== 'review_later') return false;
        } else if (strategy.classifyPhase(record) !== statusFilter) {
          return false;
        }
      }

      if (!query) return true;
      return (
        entry.en.includes(query) || normalizeText(entry.pt).includes(query)
      );
    });
  }, [catalog, levelFilter, posFilter, records, searchQuery, statusFilter, strategy]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const visibleEntries = filteredEntries.slice(pageStart, pageStart + PAGE_SIZE);

  const handleResetFilters = () => {
    setSearchQuery('');
    setLevelFilter('all');
    setPosFilter('all');
    setStatusFilter('all');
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <span>Classe:</span>
              <select
                value={posFilter}
                onChange={(e) => {
                  setPosFilter(e.target.value as PartOfSpeech | 'all');
                  setPage(1);
                }}
                className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-[#0F4C81] focus:outline-none"
              >
                <option value="all">Todas</option>
                {(Object.keys(POS_LABELS) as PartOfSpeech[]).map((pos) => (
                  <option key={pos} value={pos}>
                    {POS_LABELS[pos]}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-600">
              <span>Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as DictionaryStatusFilter);
                  setPage(1);
                }}
                className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-[#0F4C81] focus:outline-none"
              >
                <option value="all">Todos os status</option>
                <option value="new">Não estudadas</option>
                <option value="review_later">Revisar depois</option>
                <option value="weekly">Ciclo semanal (1–7d)</option>
                <option value="monthly">Revisão mensal (30d)</option>
                <option value="mastered">Aprendidas / Fixadas</option>
              </select>
            </label>

            {(searchQuery ||
              levelFilter !== 'all' ||
              posFilter !== 'all' ||
              statusFilter !== 'all') && (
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
            <table className="responsive-table w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pr-3 pl-5">Inglês</th>
                  <th className="px-3 py-3">Português</th>
                  <th className="hidden px-3 py-3 lg:table-cell">
                    Nível · Classe
                  </th>
                  <th className="hidden px-3 py-3 sm:table-cell">Status</th>
                  <th className="px-3 py-3">Importância</th>
                  <th className="py-3 pr-5 pl-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="sm:divide-y sm:divide-slate-100 text-sm">
                {visibleEntries.map((entry) => {
                  const record = records[entry.id] ?? null;
                  const phase = strategy.classifyPhase(record);
                  const isQueued = queuedSet.has(entry.id);
                  const isLearned = record?.manualStatus === 'learned';
                  const isReviewLater = record?.manualStatus === 'review_later';

                  return (
                    <React.Fragment key={entry.id}>
                    <tr
                      className="transition-colors duration-100 hover:bg-slate-50/70"
                    >
                      <td data-label="Inglês" className="py-3.5 pr-3 pl-5">
                        <div className="flex items-center gap-2">
                          {speechService.isSupported && (
                            <button
                              type="button"
                              onClick={() => speechService.speakEnglish(entry.en)}
                              aria-label={`Ouvir ${entry.en}`}
                              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#0F4C81]"
                            >
                              <Volume2 className="h-4 w-4" />
                            </button>
                          )}
                          <div>
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <span className="font-display text-base font-medium text-slate-900 [overflow-wrap:anywhere]">
                                {entry.en}
                              </span>
                              <span className="font-mono text-xs text-[#0F4C81]/80 [overflow-wrap:anywhere]">
                                /{getPortuguesePronunciation(entry.en)}/
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 lg:hidden">
                              {DIFFICULTY_LABELS[entry.level]} ·{' '}
                              {entry.pos.map((p) => POS_LABELS[p]).join(', ')}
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
                      </td>

                      <td data-label="Status" className="hidden px-3 py-3.5 text-xs sm:table-cell whitespace-nowrap">
                        {isReviewLater ? (
                          <span className="font-medium text-amber-700">
                            Revisar depois
                          </span>
                        ) : (
                          <span
                            className={`font-medium ${
                              phase === 'mastered'
                                ? 'text-emerald-700'
                                : phase === 'monthly'
                                  ? 'text-amber-700'
                                  : phase === 'weekly'
                                    ? 'text-[#0F4C81]'
                                    : 'text-slate-400'
                            }`}
                          >
                            {isLearned ? 'Aprendida' : PHASE_LABEL_PT[phase]}
                          </span>
                        )}
                        {record && !isLearned && (
                          <span className="ml-1.5 text-slate-400">
                            · {formatRelativeDuePt(record.nextReviewDate, todayIso)}
                          </span>
                        )}
                      </td>

                      <td data-label="Importância" className="px-3 py-3.5 whitespace-nowrap">
                        <ImportanceSelector
                          compact
                          value={importanceByWordId[entry.id] ?? DEFAULT_WORD_IMPORTANCE}
                          onChange={(importance) => onSetWordImportance(entry.id, importance)}
                        />
                      </td>

                      <td data-label="Ações" className="py-3.5 pr-5 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {entry.enrichment && (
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
                          )}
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
                    {expandedId === entry.id && entry.enrichment && (
                      <tr className="bg-slate-50/50">
                        <td colSpan={6} className="px-5 pb-4 pt-1">
                          <WordEnrichment enrichment={entry.enrichment} />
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
