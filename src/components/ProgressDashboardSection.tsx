import React, { useMemo, useState } from 'react';
import { DailyActivityLog, WordMemoryRecord } from '../domain/types';
import { StudyMetrics } from '../hooks/useStudyEngine';
import { formatShortDatePt } from '../services/dateUtils';
import {
  buildProgressAnalytics,
  HeatmapCell,
  ProgressRangeDays,
} from '../services/progressAnalytics';

interface ProgressDashboardSectionProps {
  readonly dailyLogs: Record<string, DailyActivityLog>;
  readonly records: Record<string, WordMemoryRecord>;
  readonly metrics: StudyMetrics;
  readonly todayIso: string;
}

const RANGE_OPTIONS: readonly { days: ProgressRangeDays; label: string }[] = [
  { days: 7, label: '7 dias' },
  { days: 30, label: '30 dias' },
  { days: 90, label: '90 dias' },
];

const INTENSITY_CLASS: Record<HeatmapCell['intensity'], string> = {
  0: 'bg-slate-100 hover:bg-slate-200',
  1: 'bg-[#0F4C81]/25 hover:bg-[#0F4C81]/40',
  2: 'bg-[#0F4C81]/60 hover:bg-[#0F4C81]/75',
  3: 'bg-[#0F4C81] hover:bg-[#0B3B66]',
};

export const ProgressDashboardSection: React.FC<ProgressDashboardSectionProps> = ({
  dailyLogs,
  records,
  metrics,
  todayIso,
}) => {
  const [rangeDays, setRangeDays] = useState<ProgressRangeDays>(30);
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const [selectedHeatIdx, setSelectedHeatIdx] = useState<number>(83);

  const analytics = useMemo(
    () =>
      buildProgressAnalytics({
        dailyLogs,
        records,
        todayIso,
        rangeDays,
        totalCatalog: metrics.totalCatalog,
        dailyNewGoal: metrics.dailyNewGoal,
      }),
    [
      dailyLogs,
      metrics.dailyNewGoal,
      metrics.totalCatalog,
      rangeDays,
      records,
      todayIso,
    ],
  );

  const activePointIndex =
    selectedPointIdx !== null && selectedPointIdx < analytics.series.length
      ? selectedPointIdx
      : analytics.series.length - 1;
  const inspectedPoint = analytics.series[activePointIndex];
  const inspectedHeat =
    analytics.heatmap84Days[selectedHeatIdx] ??
    analytics.heatmap84Days[analytics.heatmap84Days.length - 1];

  // Geometria SVG para a curva de evolução acumulada
  const chartGeom = useMemo(() => {
    const width = 640;
    const height = 176;
    const padX = 8;
    const padTop = 14;
    const padBottom = 14;
    const plotW = width - padX * 2;
    const plotH = height - padTop - padBottom;

    const values = analytics.series.map((p) => p.cumulativeStudied);
    const minVal = Math.min(...values, 0);
    const maxVal = Math.max(...values, 5);
    const span = Math.max(1, maxVal - minVal);
    const count = analytics.series.length;

    const coords = analytics.series.map((p, idx) => {
      const x =
        count > 1 ? padX + (idx / (count - 1)) * plotW : padX + plotW / 2;
      const y = padTop + plotH - ((p.cumulativeStudied - minVal) / span) * plotH;
      return { x, y, point: p, idx };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    return { width, height, padTop, plotH, maxVal, coords, linePath, areaPath };
  }, [analytics.series]);

  const maxDailyActivity = useMemo(
    () => Math.max(5, ...analytics.series.map((p) => p.totalActivity)),
    [analytics.series],
  );

  // Agrupa os 84 dias em 12 colunas de 7 dias
  const heatmapWeeks = useMemo(() => {
    const weeks: { cell: HeatmapCell; idx: number }[][] = [];
    for (let w = 0; w < 12; w++) {
      const col: { cell: HeatmapCell; idx: number }[] = [];
      for (let d = 0; d < 7; d++) {
        const idx = w * 7 + d;
        const cell = analytics.heatmap84Days[idx];
        if (cell) col.push({ cell, idx });
      }
      weeks.push(col);
    }
    return weeks;
  }, [analytics.heatmap84Days]);

  const handleRangeChange = (nextRange: ProgressRangeDays) => {
    setRangeDays(nextRange);
    setSelectedPointIdx(null);
  };

  return (
    <div className="mb-8 space-y-8">
      {/* Cabeçalho da seção de evolução + seletor de janela */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Dashboard de evolução no tempo
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Crescimento acumulado de vocabulário, precisão de memória e constância
            de estudo salvos no seu SQLite local.
          </p>
        </div>

        <div
          role="group"
          aria-label="Período de análise"
          className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-200/70 p-1"
        >
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.days}
              type="button"
              onClick={() => handleRangeChange(opt.days)}
              className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                rangeDays === opt.days
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Faixa de 4 KPIs de progresso temporal */}
      <dl className="grid grid-cols-2 gap-5 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:grid-cols-4">
        <div>
          <dt className="text-xs text-slate-500">Vocabulário acumulado</dt>
          <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {analytics.totalStudiedAllTime.toLocaleString('pt-BR')}
          </dd>
          <p className="mt-0.5 text-xs text-emerald-700">
            +{analytics.newInRange.toLocaleString('pt-BR')} novas nos últimos{' '}
            {rangeDays}d
          </p>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Taxa de retenção</dt>
          <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F4C81]">
            {analytics.retentionAccuracyPct !== null
              ? `${analytics.retentionAccuracyPct}%`
              : '—'}
          </dd>
          <p className="mt-0.5 text-xs text-slate-500">
            {analytics.reviewsInRange.toLocaleString('pt-BR')} revisões nos últimos{' '}
            {rangeDays}d
          </p>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Sequência ativa</dt>
          <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {metrics.streakDays} {metrics.streakDays === 1 ? 'dia' : 'dias'}
          </dd>
          <p className="mt-0.5 text-xs text-slate-500">
            {analytics.activeDaysInRange} de {rangeDays} dias estudados
          </p>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Ritmo médio</dt>
          <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {analytics.averageNewPerActiveDay > 0
              ? `${analytics.averageNewPerActiveDay}/dia`
              : `${metrics.dailyNewGoal}/dia`}
          </dd>
          <p className="mt-0.5 text-xs text-slate-500">
            {analytics.averageNewPerActiveDay > 0
              ? 'Média nos dias ativos'
              : 'Meta configurada atual'}
          </p>
        </div>
      </dl>

      {/* Curva de crescimento + Mapa de constância 12 semanas */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Gráfico de evolução acumulada + atividade diária */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Crescimento do vocabulário ({rangeDays} dias)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Curva acumulada e volume diário de palavras novas e revisões.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#0F4C81]" aria-hidden="true" />
                Acumulado
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-emerald-500" aria-hidden="true" />
                Novas/dia
              </span>
            </div>
          </div>

          <div className="mt-5">
            <svg
              viewBox={`0 0 ${chartGeom.width} ${chartGeom.height}`}
              className="h-44 w-full overflow-visible"
              role="img"
              aria-label={`Gráfico de crescimento de vocabulário nos últimos ${rangeDays} dias`}
            >
              {/* Linhas horizontais sutis de referência */}
              {[0, 0.5, 1].map((ratio) => {
                const y = chartGeom.padTop + chartGeom.plotH * ratio;
                return (
                  <line
                    key={ratio}
                    x1={8}
                    y1={y}
                    x2={chartGeom.width - 8}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeWidth="1"
                    strokeDasharray={ratio === 1 ? undefined : '3 3'}
                  />
                );
              })}

              {/* Área preenchida da curva acumulada */}
              {chartGeom.areaPath && (
                <path d={chartGeom.areaPath} fill="#0F4C81" fillOpacity="0.08" />
              )}

              {/* Linha da curva acumulada */}
              {chartGeom.linePath && (
                <path
                  d={chartGeom.linePath}
                  fill="none"
                  stroke="#0F4C81"
                  strokeWidth="2.25"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* Pontos clicáveis/inspecionáveis */}
              {chartGeom.coords.map(({ x, y, idx, point }) => {
                const isSelected = idx === activePointIndex;
                return (
                  <g key={point.date}>
                    <rect
                      x={x - Math.max(4, chartGeom.width / analytics.series.length / 2)}
                      y={0}
                      width={Math.max(8, chartGeom.width / analytics.series.length)}
                      height={chartGeom.height}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setSelectedPointIdx(idx)}
                      onClick={() => setSelectedPointIdx(idx)}
                    />
                    {isSelected && (
                      <>
                        <line
                          x1={x}
                          y1={chartGeom.padTop}
                          x2={x}
                          y2={chartGeom.padTop + chartGeom.plotH}
                          stroke="#94A3B8"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                        />
                        <circle
                          cx={x}
                          cy={y}
                          r={4.5}
                          fill="#0F4C81"
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                      </>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Mini barras de atividade diária sincronizadas */}
            <div
              className="mt-2 flex h-10 items-end gap-px border-b border-slate-100 pb-1"
              aria-label="Volume diário de estudo"
            >
              {analytics.series.map((p, idx) => {
                const isSelected = idx === activePointIndex;
                const newPct = Math.round((p.newWords / maxDailyActivity) * 100);
                const revPct = Math.round((p.reviews / maxDailyActivity) * 100);
                return (
                  <button
                    key={p.date}
                    type="button"
                    onMouseEnter={() => setSelectedPointIdx(idx)}
                    onClick={() => setSelectedPointIdx(idx)}
                    title={`${formatShortDatePt(p.date)}: ${p.newWords} novas, ${p.reviews} revisões`}
                    className={`flex h-full flex-1 cursor-pointer flex-col justify-end rounded-t-xs transition-colors ${
                      isSelected ? 'bg-slate-100' : ''
                    }`}
                  >
                    {p.reviews > 0 && (
                      <div
                        className="w-full rounded-t-xs bg-[#0F4C81]/45"
                        style={{ height: `${Math.max(12, revPct)}%` }}
                      />
                    )}
                    {p.newWords > 0 && (
                      <div
                        className="w-full bg-emerald-500"
                        style={{ height: `${Math.max(12, newPct)}%` }}
                      />
                    )}
                    {p.totalActivity === 0 && (
                      <div className="h-px w-full bg-slate-200" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-1.5 flex items-center justify-between font-mono text-xs tabular-nums text-slate-400">
              <span>{formatShortDatePt(analytics.series[0].date)}</span>
              <span>
                {formatShortDatePt(
                  analytics.series[Math.floor(analytics.series.length / 2)].date,
                )}
              </span>
              <span>Hoje</span>
            </div>
          </div>

          {inspectedPoint && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <span className="font-medium text-slate-900">
                {inspectedPoint.date === todayIso
                  ? `Hoje (${formatShortDatePt(inspectedPoint.date)})`
                  : formatShortDatePt(inspectedPoint.date)}
              </span>
              <span className="font-mono tabular-nums">
                Total: {inspectedPoint.cumulativeStudied} · {inspectedPoint.newWords}{' '}
                novas · {inspectedPoint.reviews} revisões
                {inspectedPoint.accuracyPct !== null
                  ? ` · ${inspectedPoint.accuracyPct}% acerto`
                  : ''}
              </span>
            </div>
          )}
        </div>

        {/* Mapa de constância das últimas 12 semanas */}
        <div className="flex min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-5">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Constância (últimas 12 semanas)
              </h3>
              <span className="font-mono text-xs tabular-nums text-slate-400">
                84 dias
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Cada quadrado representa um dia. Toque ou passe o mouse para ver os
              detalhes.
            </p>

            <div
              className="mt-5 grid grid-cols-12 gap-1.5"
              role="grid"
              aria-label="Mapa de constância das últimas 12 semanas"
            >
              {heatmapWeeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map(({ cell, idx }) => {
                    const isSelected = idx === selectedHeatIdx;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onMouseEnter={() => setSelectedHeatIdx(idx)}
                        onClick={() => setSelectedHeatIdx(idx)}
                        title={`${formatShortDatePt(cell.date)}: ${cell.totalActivity} interações`}
                        aria-label={`${formatShortDatePt(cell.date)}: ${cell.newWords} novas e ${cell.reviews} revisões`}
                        className={`aspect-square w-full cursor-pointer rounded-xs transition-colors ${
                          INTENSITY_CLASS[cell.intensity]
                        } ${isSelected ? 'ring-2 ring-slate-900 ring-offset-1' : ''}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
              <span>12 semanas atrás</span>
              <div className="flex items-center gap-1">
                <span className="mr-1">Menos</span>
                <span className="h-2.5 w-2.5 rounded-xs bg-slate-100" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0F4C81]/25" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0F4C81]/60" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0F4C81]" />
                <span className="ml-1">Mais</span>
              </div>
            </div>
          </div>

          {inspectedHeat && (
            <div className="mt-5 border-t border-slate-100 pt-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-900">
                  {inspectedHeat.date === todayIso
                    ? `Hoje (${formatShortDatePt(inspectedHeat.date)})`
                    : formatShortDatePt(inspectedHeat.date)}
                </span>
                <span className="font-mono tabular-nums text-slate-600">
                  {inspectedHeat.totalActivity === 0
                    ? 'Sem atividade registrada'
                    : `${inspectedHeat.newWords} novas · ${inspectedHeat.reviews} revisões`}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
