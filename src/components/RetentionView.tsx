import React, { useMemo, useState } from 'react';
import { Bookmark, CheckCircle2 } from 'lucide-react';
import { IDictionaryCatalog } from '../data/dictionaryCatalog';
import {
  DailyActivityLog,
  DEFAULT_WORD_IMPORTANCE,
  DIFFICULTY_CEFR,
  DIFFICULTY_LABELS,
  DifficultyLevel,
  STAGE_LABELS,
  WordImportanceLevel,
  WordMemoryRecord,
} from '../domain/types';
import { StudyMetrics } from '../hooks/useStudyEngine';
import { formatRelativeDuePt, formatShortDatePt } from '../services/dateUtils';
import { ISpacedRepetitionStrategy } from '../services/spacedRepetitionStrategy';
import { ProgressDashboardSection } from './ProgressDashboardSection';
import { ImportanceSelector } from './ImportanceSelector';

interface RetentionViewProps {
  readonly catalog: IDictionaryCatalog;
  readonly records: Record<string, WordMemoryRecord>;
  readonly dailyLogs: Record<string, DailyActivityLog>;
  readonly metrics: StudyMetrics;
  readonly strategy: ISpacedRepetitionStrategy;
  readonly todayIso: string;
  readonly onToggleLearned: (wordId: string) => void;
  readonly onToggleReviewLater: (wordId: string, deferDays?: number) => void;
  readonly onStudyReviewLater: () => void;
  readonly onGoToStudy: () => void;
  readonly importanceByWordId: Record<string, WordImportanceLevel>;
  readonly onSetWordImportance: (wordId: string, importance: WordImportanceLevel) => void;
}

type AgendaFilter = 'all' | 'weekly' | 'monthly' | 'learned' | 'review_later';

const LEVELS_ORDER: readonly DifficultyLevel[] = ['basic', 'intermediate', 'advanced'];

export const RetentionView: React.FC<RetentionViewProps> = ({
  catalog,
  records,
  dailyLogs,
  metrics,
  strategy,
  todayIso,
  onToggleLearned,
  onToggleReviewLater,
  onStudyReviewLater,
  onGoToStudy,
  importanceByWordId,
  onSetWordImportance,
}) => {
  const [selectedDayOffset, setSelectedDayOffset] = useState<number>(0);
  const [agendaFilter, setAgendaFilter] = useState<AgendaFilter>('all');

  const maxDailyForecast = useMemo(() => {
    return Math.max(4, ...metrics.forecastNext30Days.map((day) => day.total));
  }, [metrics.forecastNext30Days]);

  const selectedForecast = metrics.forecastNext30Days[selectedDayOffset];

  const scheduledRecords = useMemo(() => {
    return Object.values(records)
      .map((record) => ({
        record,
        entry: catalog.getById(record.wordId),
        phase: strategy.classifyPhase(record),
      }))
      .filter(
        (
          item,
        ): item is {
          record: WordMemoryRecord;
          entry: NonNullable<ReturnType<IDictionaryCatalog['getById']>>;
          phase: ReturnType<ISpacedRepetitionStrategy['classifyPhase']>;
        } => {
          if (!item.entry) return false;
          if (agendaFilter === 'all') return true;
          if (agendaFilter === 'learned') {
            return item.record.manualStatus === 'learned' || item.phase === 'mastered';
          }
          if (agendaFilter === 'review_later') {
            return item.record.manualStatus === 'review_later';
          }
          return item.phase === agendaFilter;
        },
      )
      .sort((a, b) => a.record.nextReviewDate.localeCompare(b.record.nextReviewDate));
  }, [agendaFilter, catalog, records, strategy]);

  const handleStudyMarked = () => {
    onStudyReviewLater();
    onGoToStudy();
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Progresso e retenção
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Meça sua evolução ao longo do tempo e acompanhe o calendário de reforço
            semanal (1d → 3d → 7d) e revisão mensal (30 dias).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {metrics.reviewLaterCount > 0 && (
            <button
              type="button"
              onClick={handleStudyMarked}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50/70 px-3.5 text-xs font-medium text-amber-900 whitespace-nowrap transition-colors hover:bg-amber-50"
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              Revisar marcadas ({metrics.reviewLaterCount})
            </button>
          )}
          <button
            type="button"
            onClick={onGoToStudy}
            className="inline-flex h-10 w-fit cursor-pointer items-center rounded-lg bg-[#0F4C81] px-4 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0B3B66]"
          >
            Ir para sessão de estudo
          </button>
        </div>
      </div>

      {/* Dashboard de evolução ao longo do tempo (7d / 30d / 90d + constância 12 semanas) */}
      <ProgressDashboardSection
        dailyLogs={dailyLogs}
        records={records}
        metrics={metrics}
        todayIso={todayIso}
      />

      {/* Faixa de 4 indicadores de retenção por etapa */}
      <dl className="mb-8 grid grid-cols-2 gap-5 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:grid-cols-4">
        <div>
          <dt className="text-xs text-slate-500">Ciclo semanal (1–7 dias)</dt>
          <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F4C81]">
            {metrics.weeklyCount.toLocaleString('pt-BR')}
          </dd>
          <p className="mt-0.5 text-xs text-slate-500">
            {metrics.dueWeeklyCount} pendente{metrics.dueWeeklyCount === 1 ? '' : 's'}{' '}
            hoje
          </p>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Revisão mensal (30 dias)</dt>
          <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {metrics.monthlyCount.toLocaleString('pt-BR')}
          </dd>
          <p className="mt-0.5 text-xs text-slate-500">
            {metrics.dueMonthlyCount} pendente{metrics.dueMonthlyCount === 1 ? '' : 's'}{' '}
            hoje
          </p>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Aprendidas / Fixadas</dt>
          <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {metrics.masteredCount.toLocaleString('pt-BR')}
          </dd>
          <p className="mt-0.5 text-xs text-slate-500">
            {metrics.learnedManualCount} marcada
            {metrics.learnedManualCount === 1 ? '' : 's'} manualmente
          </p>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Revisar depois</dt>
          <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {metrics.reviewLaterCount.toLocaleString('pt-BR')}
          </dd>
          <p className="mt-0.5 text-xs text-slate-500">
            Salvas para revisão posterior
          </p>
        </div>
      </dl>

      {/* Previsão de 30 dias + Progresso por nível */}
      <div className="mb-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Previsão de revisões (próximos 30 dias)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Clique em qualquer dia para inspecionar a carga prevista.
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0F4C81]" aria-hidden="true" />
                Semanal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
                Mensal
              </span>
            </div>
          </div>

          <div
            className="mt-6 flex h-44 items-end gap-1 border-b border-slate-200 pb-1"
            role="list"
            aria-label="Revisões previstas nos próximos 30 dias"
          >
            {metrics.forecastNext30Days.map((day) => {
              const isSelected = day.dayOffset === selectedDayOffset;
              const weeklyHeight = Math.round(
                (day.weeklyCount / maxDailyForecast) * 100,
              );
              const monthlyHeight = Math.round(
                (day.monthlyCount / maxDailyForecast) * 100,
              );

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDayOffset(day.dayOffset)}
                  title={`${formatShortDatePt(day.date)}: ${day.total} revisões`}
                  aria-label={`${formatShortDatePt(day.date)}: ${day.weeklyCount} semanais e ${day.monthlyCount} mensais`}
                  className={`group flex h-full flex-1 cursor-pointer flex-col justify-end rounded-t-xs px-px transition-colors ${
                    isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex h-full w-full flex-col justify-end gap-px">
                    {day.monthlyCount > 0 && (
                      <div
                        className="w-full rounded-t-xs bg-amber-500"
                        style={{ height: `${Math.max(6, monthlyHeight)}%` }}
                      />
                    )}
                    {day.weeklyCount > 0 && (
                      <div
                        className="w-full rounded-t-xs bg-[#0F4C81]"
                        style={{ height: `${Math.max(6, weeklyHeight)}%` }}
                      />
                    )}
                    {day.total === 0 && (
                      <div className="h-0.5 w-full bg-slate-200" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between font-mono text-xs tabular-nums text-slate-400">
            <span>Hoje</span>
            <span>+7 dias</span>
            <span>+15 dias</span>
            <span>+30 dias</span>
          </div>

          {selectedForecast && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <span className="font-medium text-slate-900">
                {selectedForecast.dayOffset === 0
                  ? `Hoje (${formatShortDatePt(selectedForecast.date)})`
                  : `${formatShortDatePt(selectedForecast.date)} (+${selectedForecast.dayOffset}d)`}
              </span>
              <span className="font-mono tabular-nums">
                {selectedForecast.total}{' '}
                {selectedForecast.total === 1 ? 'revisão' : 'revisões'} ·{' '}
                {selectedForecast.weeklyCount} semanal ·{' '}
                {selectedForecast.monthlyCount} mensal
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">
            Cobertura por dificuldade
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Distribuição das {metrics.totalCatalog.toLocaleString('pt-BR')} palavras entre os 3 níveis.
          </p>

          <div className="mt-6 space-y-6">
            {LEVELS_ORDER.map((level) => {
              const summary = metrics.byLevel[level];
              const pct =
                summary.total > 0
                  ? Math.round((summary.studied / summary.total) * 1000) / 10
                  : 0;
              const barColor =
                level === 'basic'
                  ? 'bg-emerald-600'
                  : level === 'intermediate'
                    ? 'bg-[#0F4C81]'
                    : 'bg-amber-600';

              return (
                <div key={level}>
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-semibold text-slate-900">
                      {DIFFICULTY_LABELS[level]} ({DIFFICULTY_CEFR[level]})
                    </span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {summary.studied} / {summary.total} ({pct}%)
                    </span>
                  </div>

                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${barColor} transition-transform duration-200 origin-left`}
                      style={{
                        transform: `scaleX(${Math.min(1, summary.studied / Math.max(1, summary.total))})`,
                      }}
                    />
                  </div>

                  <p className="mt-1.5 text-xs text-slate-500">
                    Semanal:{' '}
                    <span className="font-mono tabular-nums">{summary.weekly}</span>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    Mensal:{' '}
                    <span className="font-mono tabular-nums">{summary.monthly}</span>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    Aprendidas:{' '}
                    <span className="font-mono tabular-nums">{summary.mastered}</span>
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lista de palavras registradas com filtro */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Agenda de palavras registradas
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Filtre por ciclo semanal, mensal, aprendidas ou marcadas para revisar
              depois.
            </p>
          </div>

          <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'review_later', label: 'Revisar depois' },
                { id: 'weekly', label: 'Semanal' },
                { id: 'monthly', label: 'Mensal' },
                { id: 'learned', label: 'Aprendidas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAgendaFilter(tab.id)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  agendaFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {scheduledRecords.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-900">
              Nenhuma palavra nesta categoria ainda.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Estude suas palavras diárias ou marque termos diretamente no dicionário.
            </p>
            <button
              type="button"
              onClick={onGoToStudy}
              className="mt-4 cursor-pointer rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B3B66]"
            >
              Começar estudo de hoje
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="responsive-table w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pr-3 pl-6">Palavra</th>
                  <th className="px-3 py-3">Tradução</th>
                  <th className="px-3 py-3">Etapa / Marcação</th>
                  <th className="px-3 py-3">Importância</th>
                  <th className="px-3 py-3">Próxima revisão</th>
                  <th className="py-3 pr-6 pl-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="sm:divide-y sm:divide-slate-100 text-sm">
                {scheduledRecords.slice(0, 80).map(({ entry, record, phase }) => {
                  const isLearned = record.manualStatus === 'learned';
                  const isReviewLater = record.manualStatus === 'review_later';

                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/60">
                      <td data-label="Palavra" className="py-3 pr-3 pl-6 [overflow-wrap:anywhere]">
                        <span className="font-display font-medium text-slate-900">
                          {entry.en}
                        </span>
                        <span className="ml-2 text-xs text-slate-400">
                          {DIFFICULTY_LABELS[entry.level]}
                        </span>
                      </td>
                      <td data-label="Tradução" className="px-3 py-3 text-slate-600 [overflow-wrap:anywhere]">{entry.pt}</td>
                      <td data-label="Etapa" className="px-3 py-3 text-xs whitespace-nowrap">
                        {isReviewLater ? (
                          <span className="font-medium text-amber-700">
                            Revisar depois
                          </span>
                        ) : isLearned ? (
                          <span className="font-medium text-emerald-700">
                            Aprendida (manual)
                          </span>
                        ) : (
                          <span
                            className={`font-medium ${
                              phase === 'mastered'
                                ? 'text-emerald-700'
                                : phase === 'monthly'
                                  ? 'text-amber-700'
                                  : 'text-[#0F4C81]'
                            }`}
                          >
                            {STAGE_LABELS[record.stage]}
                          </span>
                        )}
                      </td>
                      <td data-label="Importância" className="px-3 py-3 whitespace-nowrap">
                        <ImportanceSelector
                          compact
                          value={importanceByWordId[entry.id] ?? DEFAULT_WORD_IMPORTANCE}
                          onChange={(importance) => onSetWordImportance(entry.id, importance)}
                        />
                      </td>
                      <td data-label="Próxima revisão" className="px-3 py-3 text-xs whitespace-nowrap text-slate-700">
                        {isLearned ? (
                          <span className="text-slate-400">Concluída</span>
                        ) : (
                          <>
                            <span className="font-medium">
                              {formatRelativeDuePt(record.nextReviewDate, todayIso)}
                            </span>
                            <span className="ml-1.5 font-mono tabular-nums text-slate-400">
                              ({formatShortDatePt(record.nextReviewDate)})
                            </span>
                          </>
                        )}
                      </td>
                      <td data-label="Ações" className="py-3 pr-6 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleLearned(entry.id)}
                            className={`inline-flex h-10 cursor-pointer sm:h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors ${
                              isLearned
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 text-slate-600 hover:border-emerald-500 hover:text-emerald-700'
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Aprendido
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleReviewLater(entry.id, 1)}
                            className={`inline-flex h-10 cursor-pointer sm:h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors ${
                              isReviewLater
                                ? 'border-amber-300 bg-amber-50 text-amber-900'
                                : 'border-slate-200 text-slate-600 hover:border-amber-500 hover:text-amber-700'
                            }`}
                          >
                            <Bookmark className="h-3 w-3" aria-hidden="true" />
                            Revisar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
