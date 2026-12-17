import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info, TrendingUp } from 'lucide-react';
import type { AnalyticsSummary, CourseSummary, ThemeMode } from '../types/enamed';
import { fmtDec, fmtDeltaPct, fmtDeltaPp, fmtInt, fmtPct } from '../utils/format';
import { computeLinearRegression, formatPValue, splitQuadrants } from '../utils/stats';
import { ChartCanvas } from './ui/ChartCanvas';
import { ConceptBadge } from './ui/ConceptBadge';

interface EvolutionViewProps {
  courses: CourseSummary[];
  analytics: AnalyticsSummary;
  theme: ThemeMode;
  onOpenDrawer: (coCurso: string) => void;
}

type RegMetric = 'pp' | 'tri';
type RegScope = 'all' | 'publica' | 'privada' | 'shrink';
type QuadrantKey = 'shrinkUp' | 'growUp' | 'shrinkDown' | 'growDown';

const CHART_FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif';

export function EvolutionView({
  courses,
  analytics,
  theme,
  onOpenDrawer,
}: EvolutionViewProps) {
  const [minPairN, setMinPairN] = useState(20);
  const [selectedCell, setSelectedCell] = useState<{ c25: number; c26: number } | null>(null);
  const [regMetric, setRegMetric] = useState<RegMetric>('pp');
  const [regScope, setRegScope] = useState<RegScope>('all');
  const [selectedQuadrant, setSelectedQuadrant] = useState<QuadrantKey | null>(null);

  const pairedCourses = useMemo(
    () =>
      courses.filter(
        (c) =>
          c.edicoes['2025']?.conceitoMec != null &&
          c.edicoes['2026']?.conceitoMec != null &&
          c.delta25to26.pp !== null,
      ),
    [courses],
  );

  const moversPool = useMemo(
    () =>
      pairedCourses.filter(
        (c) =>
          (c.edicoes['2025']?.avaliados ?? 0) >= minPairN &&
          (c.edicoes['2026']?.avaliados ?? 0) >= minPairN,
      ),
    [pairedCourses, minPairN],
  );

  const topClimbers = useMemo(
    () => [...moversPool].sort((a, b) => (b.delta25to26.pp ?? 0) - (a.delta25to26.pp ?? 0)).slice(0, 10),
    [moversPool],
  );

  const topDrops = useMemo(
    () => [...moversPool].sort((a, b) => (a.delta25to26.pp ?? 0) - (b.delta25to26.pp ?? 0)).slice(0, 10),
    [moversPool],
  );

  const cellCourses = useMemo(() => {
    if (!selectedCell) return [];
    return pairedCourses
      .filter(
        (c) =>
          c.edicoes['2025']?.conceitoMec === selectedCell.c25 &&
          c.edicoes['2026']?.conceitoMec === selectedCell.c26,
      )
      .sort((a, b) => (b.delta25to26.pp ?? 0) - (a.delta25to26.pp ?? 0));
  }, [pairedCourses, selectedCell]);

  const newcomers2026 = useMemo(
    () =>
      courses
        .filter((c) => c.delta25to26.estreante2026)
        .sort(
          (a, b) =>
            (b.edicoes['2026']?.pctProficiencia ?? 0) - (a.edicoes['2026']?.pctProficiencia ?? 0),
        ),
    [courses],
  );

  const exited2026 = useMemo(
    () =>
      courses.filter(
        (c) => c.edicoes['2025']?.conceitoMec != null && c.edicoes['2026']?.conceitoMec == null,
      ),
    [courses],
  );

  const scatterData = useMemo(() => {
    type ScatterItem = { x: number; y: number; c: CourseSummary };
    const subiu: ScatterItem[] = [];
    const manteve: ScatterItem[] = [];
    const caiu: ScatterItem[] = [];
    const all: ScatterItem[] = [];

    for (const c of pairedCourses) {
      const x = c.delta25to26.nDiffPct;
      const cd = c.delta25to26.conceitoDiff;
      if (x === null || cd === null) continue;
      if (regScope === 'publica' && !c.categoria.startsWith('Pública')) continue;
      if (regScope === 'privada' && c.categoria.startsWith('Pública')) continue;
      if (regScope === 'shrink' && x >= 0) continue;

      let y: number | null = null;
      if (regMetric === 'pp') {
        y = c.delta25to26.pp;
      } else {
        const n25 = c.edicoes['2025']?.notaMedia;
        const n26 = c.edicoes['2026']?.notaMedia;
        if (n25 != null && n26 != null) {
          y = Math.round((n26 - n25) * 100) / 100;
        }
      }
      if (y === null) continue;

      const pt = { x, y, c };
      all.push(pt);
      if (cd > 0) subiu.push(pt);
      else if (cd === 0) manteve.push(pt);
      else caiu.push(pt);
    }

    const regression = computeLinearRegression(all);
    const quadrants = splitQuadrants(all);
    return { subiu, manteve, caiu, all, regression, quadrants };
  }, [pairedCourses, regMetric, regScope]);

  const quadrantCourses = useMemo(() => {
    if (!selectedQuadrant) return [];
    return [...scatterData.quadrants[selectedQuadrant]].sort((a, b) => b.y - a.y);
  }, [scatterData.quadrants, selectedQuadrant]);

  const { matrix, summary, pairedTotal } = analytics.transitionMatrix;

  const QUADRANT_META: {
    key: QuadrantKey;
    label: string;
    shortHint: string;
    tone: 'up' | 'down' | 'neutral';
  }[] = [
    {
      key: 'shrinkUp',
      label: 'Encolheu e subiu',
      shortHint: 'Δn < 0 · Δnota > 0',
      tone: 'up',
    },
    {
      key: 'growUp',
      label: 'Cresceu e subiu',
      shortHint: 'Δn ≥ 0 · Δnota > 0',
      tone: 'neutral',
    },
    {
      key: 'shrinkDown',
      label: 'Encolheu e caiu',
      shortHint: 'Δn < 0 · Δnota ≤ 0',
      tone: 'down',
    },
    {
      key: 'growDown',
      label: 'Cresceu e caiu',
      shortHint: 'Δn ≥ 0 · Δnota ≤ 0',
      tone: 'down',
    },
  ];

  const reg = scatterData.regression;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-1.5 min-w-0">
          <p className="text-xs font-semibold" style={{ color: 'var(--accent-ink)' }}>
            Série Longitudinal · 328 cursos pareados por{' '}
            <span className="font-mono-code">CO_CURSO</span>
          </p>
          <h1 className="heading-apple text-2xl sm:text-3xl text-primary">
            Evolução 2025&nbsp;→&nbsp;2026 e Efeito do Tamanho de Turma
          </h1>
          <p className="text-sm text-secondary leading-relaxed">
            Como os cursos de Medicina mudaram entre a primeira e a segunda edição do ENAMED — com
            correlação linear entre redução de concluintes avaliados e variação de desempenho.
          </p>
        </div>

        <div className="inline-flex items-center gap-2.5 surface rounded-[12px] px-3.5 py-2 max-w-full">
          <label
            htmlFor="minPairNRange"
            className="text-xs font-medium text-secondary whitespace-nowrap shrink-0"
          >
            Mín. avaliados (25&nbsp;&amp;&nbsp;26):
          </label>
          <input
            id="minPairNRange"
            type="range"
            min={0}
            max={80}
            step={10}
            value={minPairN}
            onChange={(e) => setMinPairN(Number(e.target.value))}
            className="w-24 ds-range cursor-pointer"
          />
          <span className="tabular-num text-xs font-semibold min-w-[2ch] text-right text-primary">
            {minPairN}
          </span>
        </div>
      </div>

      {/* Movers Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <MoversCard
          title={'Maiores Altas (2025\u00A0→\u00A02026)'}
          subtitle={`Top 10 avanços em pontos percentuais · n\u00A0≥\u00A0${minPairN} nos dois anos`}
          icon="up"
          items={topClimbers}
          onOpenDrawer={onOpenDrawer}
        />
        <MoversCard
          title={'Maiores Quedas (2025\u00A0→\u00A02026)'}
          subtitle={`Top 10 recuos em pontos percentuais · n\u00A0≥\u00A0${minPairN} nos dois anos`}
          icon="down"
          items={topDrops}
          onOpenDrawer={onOpenDrawer}
        />
      </div>

      {/* Transition Matrix + Cohort Shrinkage Linear Regression Scatter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* 5x5 Matrix */}
        <div className="lg:col-span-5 surface rounded-[20px] p-5 sm:p-6 space-y-4 min-w-0">
          <div className="min-w-0">
            <h2 className="heading-apple text-[15px] text-primary">
              Matriz de Transição de Conceitos MEC (25&nbsp;→&nbsp;26)
            </h2>
            <p className="text-xs text-muted mt-1">
              {pairedTotal} cursos com conceito nas duas edições · clique em uma célula para listar
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-center tabular-num text-xs">
              <thead>
                <tr className="text-[11px] text-muted">
                  <th className="p-1.5 text-left font-medium whitespace-nowrap">25 \ 26</th>
                  {[1, 2, 3, 4, 5].map((c6) => (
                    <th key={c6} className="p-1.5 font-semibold whitespace-nowrap">
                      C{c6}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map((row, i) => {
                  const c25 = i + 1;
                  return (
                    <tr key={c25}>
                      <td className="p-1.5 text-left font-semibold text-muted whitespace-nowrap">
                        C{c25}
                      </td>
                      {row.map((val, j) => {
                        const c26 = j + 1;
                        const isDiag = c25 === c26;
                        const isUp = c26 > c25;
                        const isSelected =
                          selectedCell?.c25 === c25 && selectedCell?.c26 === c26;

                        let bg = 'var(--bg-subtle)';
                        let fg = 'var(--ink-muted)';
                        if (val > 0) {
                          if (isDiag) {
                            bg = 'var(--bg-hover)';
                            fg = 'var(--ink-primary)';
                          } else if (isUp) {
                            bg = 'var(--delta-up-bg)';
                            fg = 'var(--delta-up-fg)';
                          } else {
                            bg = 'var(--delta-down-bg)';
                            fg = 'var(--delta-down-fg)';
                          }
                        }

                        return (
                          <td key={c26} className="p-1">
                            <button
                              type="button"
                              disabled={val === 0}
                              onClick={() =>
                                setSelectedCell((prev) =>
                                  prev?.c25 === c25 && prev?.c26 === c26
                                    ? null
                                    : { c25, c26 },
                                )
                              }
                              className={`tactile w-full py-2.5 rounded-[10px] font-semibold tabular-num ${
                                val > 0 ? 'cursor-pointer hover:opacity-85' : 'opacity-45 cursor-default'
                              }`}
                              style={{
                                backgroundColor: bg,
                                color: fg,
                                outline: isSelected
                                  ? '2px solid var(--accent-primary)'
                                  : 'none',
                              }}
                              title={`Conceito ${c25} (2025) → Conceito ${c26} (2026): ${val} cursos`}
                            >
                              {val}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-1 text-center">
            <div className="surface-subtle rounded-[12px] p-3 min-w-0">
              <div className="text-[11px] font-medium text-muted">Subiram</div>
              <div
                className="kpi-num text-lg mt-1"
                style={{ color: 'var(--delta-up-fg)' }}
              >
                {summary.subiu.count}
              </div>
              <div className="tabular-num text-[11px] font-medium text-secondary">
                {fmtPct(summary.subiu.pct)}
              </div>
              <div className="tabular-num text-[10px] text-muted mt-0.5 whitespace-nowrap">
                Δn&nbsp;{fmtDeltaPct(summary.subiu.medianDeltaNPct)}
              </div>
            </div>
            <div className="surface-subtle rounded-[12px] p-3 min-w-0">
              <div className="text-[11px] font-medium text-muted">Mantiveram</div>
              <div className="kpi-num text-lg text-primary mt-1">
                {summary.manteve.count}
              </div>
              <div className="tabular-num text-[11px] font-medium text-secondary">
                {fmtPct(summary.manteve.pct)}
              </div>
              <div className="tabular-num text-[10px] text-muted mt-0.5 whitespace-nowrap">
                Δn&nbsp;{fmtDeltaPct(summary.manteve.medianDeltaNPct)}
              </div>
            </div>
            <div className="surface-subtle rounded-[12px] p-3 min-w-0">
              <div className="text-[11px] font-medium text-muted">Caíram</div>
              <div
                className="kpi-num text-lg mt-1"
                style={{ color: 'var(--delta-down-fg)' }}
              >
                {summary.caiu.count}
              </div>
              <div className="tabular-num text-[11px] font-medium text-secondary">
                {fmtPct(summary.caiu.pct)}
              </div>
              <div className="tabular-num text-[10px] text-muted mt-0.5 whitespace-nowrap">
                Δn&nbsp;{fmtDeltaPct(summary.caiu.medianDeltaNPct)}
              </div>
            </div>
          </div>
        </div>

        {/* Scatter + OLS Linear Regression: Δn% vs Δpp / ΔTRI */}
        <div className="lg:col-span-7 surface rounded-[20px] p-5 sm:p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="heading-apple text-[15px] text-primary flex items-center gap-1.5">
                <TrendingUp
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--accent-primary)' }}
                />
                <span>
                  Correlação Linear: Variação de Turma (Δn%) ×{' '}
                  {regMetric === 'pp' ? 'Proficiência (Δ\u00A0pp)' : 'Nota Média (Δ\u00A0TRI)'}
                </span>
              </h2>
              <p className="text-xs text-muted mt-1">
                Regressão OLS em {scatterData.all.length} cursos pareados · clique em um ponto para
                abrir o Raio-X
              </p>
            </div>

            <div className="seg-group shrink-0" role="group" aria-label="Métrica do eixo Y">
              <button
                type="button"
                onClick={() => setRegMetric('pp')}
                className={`seg-btn ${regMetric === 'pp' ? 'active' : ''}`}
              >
                Δ&nbsp;Prof.&nbsp;(pp)
              </button>
              <button
                type="button"
                onClick={() => setRegMetric('tri')}
                className={`seg-btn ${regMetric === 'tri' ? 'active' : ''}`}
              >
                Δ&nbsp;Nota&nbsp;TRI
              </button>
            </div>
          </div>

          {/* Scope Filter + Color Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              className="seg-group max-w-full overflow-x-auto no-scrollbar"
              role="group"
              aria-label="Recorte de cursos"
            >
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'publica', label: 'Públicas' },
                  { id: 'privada', label: 'Privadas' },
                  { id: 'shrink', label: 'shrink' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setRegScope(opt.id);
                    setSelectedQuadrant(null);
                  }}
                  className={`seg-btn ${regScope === opt.id ? 'active' : ''}`}
                >
                  {opt.id === 'shrink' ? (
                    <>
                      <span className="hidden sm:inline">Só redução (</span>Δn&nbsp;&lt;&nbsp;0
                      <span className="hidden sm:inline">)</span>
                    </>
                  ) : (
                    opt.label
                  )}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-secondary">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--c5-bar)' }}
                />
                Subiu
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-secondary">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--ink-muted)' }}
                />
                Manteve
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-secondary">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--c1-bar)' }}
                />
                Caiu
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-secondary">
                <span
                  className="w-4 h-0.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                />
                Reta&nbsp;OLS
              </span>
            </div>
          </div>

          <ChartCanvas
            theme={theme}
            deps={[scatterData, regMetric]}
            heightClass="h-72"
            ariaLabel="Gráfico de dispersão com reta de regressão linear entre variação de concluintes avaliados e variação de desempenho"
            referenceLines={[
              { axis: 'x', value: 0, dashed: true },
              { axis: 'y', value: 0, dashed: true },
            ]}
            onPointClick={(dsIdx, ptIdx) => {
              if (dsIdx > 2) return;
              const arr =
                dsIdx === 0
                  ? scatterData.subiu
                  : dsIdx === 1
                    ? scatterData.manteve
                    : scatterData.caiu;
              const target = arr[ptIdx];
              if (target) onOpenDrawer(target.c.coCurso);
            }}
            buildConfig={({ cssVar }) => {
              const datasets: any[] = [
                {
                  type: 'scatter',
                  label: 'Subiu de Conceito',
                  data: scatterData.subiu.map((p) => ({ x: p.x, y: p.y })),
                  backgroundColor: cssVar('--c5-bar') + 'CC',
                  pointRadius: 4.2,
                  pointHoverRadius: 6.5,
                  order: 2,
                },
                {
                  type: 'scatter',
                  label: 'Manteve Conceito',
                  data: scatterData.manteve.map((p) => ({ x: p.x, y: p.y })),
                  backgroundColor: cssVar('--ink-muted') + '8C',
                  pointRadius: 3.4,
                  pointHoverRadius: 6,
                  order: 3,
                },
                {
                  type: 'scatter',
                  label: 'Caiu de Conceito',
                  data: scatterData.caiu.map((p) => ({ x: p.x, y: p.y })),
                  backgroundColor: cssVar('--c1-bar') + 'CC',
                  pointRadius: 4.2,
                  pointHoverRadius: 6.5,
                  order: 2,
                },
              ];

              if (reg) {
                datasets.push({
                  type: 'line',
                  label: 'Reta OLS',
                  data: reg.linePoints,
                  borderColor: cssVar('--accent-primary'),
                  borderWidth: 2.25,
                  borderDash: [6, 4],
                  pointRadius: 0,
                  pointHoverRadius: 0,
                  pointHitRadius: 0,
                  fill: false,
                  tension: 0,
                  order: 1,
                });
              }

              return {
                type: 'scatter',
                data: { datasets },
                options: {
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      filter: (item) => item.datasetIndex < 3,
                      callbacks: {
                        label: (ctx) => {
                          const arr =
                            ctx.datasetIndex === 0
                              ? scatterData.subiu
                              : ctx.datasetIndex === 1
                                ? scatterData.manteve
                                : scatterData.caiu;
                          const item = arr[ctx.dataIndex];
                          if (!item) return '';
                          const c = item.c;
                          const yStr =
                            regMetric === 'pp'
                              ? `Δprof ${fmtDeltaPp(item.y)}`
                              : `ΔTRI ${item.y >= 0 ? '+' : ''}${fmtDec(item.y, 2)} pts`;
                          return `${c.sigla} · ${c.municipio} (${c.uf}): Δn ${fmtDeltaPct(item.x)} | ${yStr} (C${c.edicoes['2025']?.conceitoMec}→C${c.edicoes['2026']?.conceitoMec})`;
                        },
                      },
                    },
                  },
                  scales: {
                    x: {
                      title: {
                        display: true,
                        text: 'Variação de concluintes avaliados (Δn %)',
                        color: cssVar('--ink-secondary'),
                        font: { family: CHART_FONT, size: 11, weight: 500 },
                      },
                      grid: { color: cssVar('--border-hairline') },
                      ticks: {
                        color: cssVar('--ink-secondary'),
                        font: { family: CHART_FONT, size: 11 },
                        callback: (v) => `${v}%`,
                      },
                    },
                    y: {
                      title: {
                        display: true,
                        text:
                          regMetric === 'pp'
                            ? 'Variação de proficiência (Δ pp)'
                            : 'Variação da nota média TRI (pts)',
                        color: cssVar('--ink-secondary'),
                        font: { family: CHART_FONT, size: 11, weight: 500 },
                      },
                      grid: { color: cssVar('--border-hairline') },
                      ticks: {
                        color: cssVar('--ink-secondary'),
                        font: { family: CHART_FONT, size: 11 },
                        callback: (v) => {
                          const num = Number(v);
                          const prefix = num > 0 ? '+' : '';
                          return regMetric === 'pp' ? `${prefix}${num} pp` : `${prefix}${num}`;
                        },
                      },
                    },
                  },
                },
              };
            }}
          />

          {/* Compact OLS Statistical Metrics Strip */}
          {reg && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="surface-subtle rounded-[12px] px-3 py-2.5 min-w-0">
                <div className="text-[10px] font-medium text-muted">Pearson (r)</div>
                <div
                  className="tabular-num text-sm font-semibold mt-0.5 whitespace-nowrap"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  {fmtDec(reg.pearsonR, 2)}
                </div>
                <div className="tabular-num text-[10px] text-muted mt-0.5 whitespace-nowrap">
                  p&nbsp;{formatPValue(reg.pValue)}
                </div>
              </div>
              <div className="surface-subtle rounded-[12px] px-3 py-2.5 min-w-0">
                <div className="text-[10px] font-medium text-muted">Spearman (ρ)</div>
                <div className="tabular-num text-sm font-semibold text-primary mt-0.5 whitespace-nowrap">
                  {fmtDec(reg.spearmanRho, 2)}
                </div>
                <div className="tabular-num text-[10px] text-muted mt-0.5 whitespace-nowrap">
                  postos · n={reg.n}
                </div>
              </div>
              <div className="surface-subtle rounded-[12px] px-3 py-2.5 min-w-0">
                <div className="text-[10px] font-medium text-muted">Variância (R²)</div>
                <div className="tabular-num text-sm font-semibold text-primary mt-0.5 whitespace-nowrap">
                  {fmtPct(reg.rSquared * 100, 1)}
                </div>
                <div className="text-[10px] text-muted mt-0.5 truncate">explicada pela reta</div>
              </div>
              <div className="surface-subtle rounded-[12px] px-3 py-2.5 min-w-0">
                <div className="text-[10px] font-medium text-muted">A cada −10% turma</div>
                <div
                  className="tabular-num text-sm font-semibold mt-0.5 whitespace-nowrap"
                  style={{
                    color:
                      reg.effectPer10PctDrop >= 0
                        ? 'var(--delta-up-fg)'
                        : 'var(--delta-down-fg)',
                  }}
                >
                  {reg.effectPer10PctDrop >= 0 ? '+' : ''}
                  {regMetric === 'pp'
                    ? `${fmtDec(reg.effectPer10PctDrop, 2)}\u00A0pp`
                    : `${fmtDec(reg.effectPer10PctDrop, 2)}\u00A0pt`}
                </div>
                <div className="text-[10px] text-muted mt-0.5 truncate">inclinação linear</div>
              </div>
            </div>
          )}

          {/* Interactive 1-click Quadrant Filter Pills */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-muted mr-1 whitespace-nowrap">
                Quadrantes:
              </span>
              {QUADRANT_META.map((q) => {
                const count = scatterData.quadrants[q.key].length;
                const active = selectedQuadrant === q.key;
                return (
                  <button
                    key={q.key}
                    type="button"
                    disabled={count === 0}
                    onClick={() => setSelectedQuadrant((prev) => (prev === q.key ? null : q.key))}
                    className={`tactile inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                      count === 0 ? 'opacity-40 cursor-default' : ''
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-ink)',
                            borderColor: 'var(--accent-primary)',
                          }
                        : {
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--ink-secondary)',
                            borderColor: 'var(--border-hairline)',
                          }
                    }
                    title={q.shortHint}
                  >
                    <span>{q.label}</span>
                    <span className="tabular-num font-semibold text-primary">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="surface-subtle rounded-[12px] px-3.5 py-2.5 text-xs text-secondary flex items-start gap-2.5 leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-muted" />
            <span className="min-w-0">
              {reg ? (
                <>
                  Associação linear negativa estatisticamente{' '}
                  {reg.pValue < 0.05 ? 'significativa' : 'não significativa'} (
                  <span className="tabular-num font-semibold text-primary">
                    r&nbsp;=&nbsp;{fmtDec(reg.pearsonR, 2)}
                  </span>
                  ,{' '}
                  <span className="tabular-num font-semibold text-primary">
                    R²&nbsp;=&nbsp;{fmtPct(reg.rSquared * 100, 1)}
                  </span>
                  ): cursos que subiram de Conceito MEC tiveram redução mediana de{' '}
                  <strong className="tabular-num font-semibold text-primary">
                    {fmtDeltaPct(summary.subiu.medianDeltaNPct)}
                  </strong>{' '}
                  no total de avaliados, contra{' '}
                  <strong className="tabular-num font-semibold text-primary">
                    {fmtDeltaPct(summary.caiu.medianDeltaNPct)}
                  </strong>{' '}
                  nos que caíram. O ajuste é moderado e indica que a mudança de coorte deve ser lida
                  junto à nota, sem implicar causalidade isolada.
                </>
              ) : (
                'Selecione um recorte com ao menos 3 cursos pareados para calcular a regressão linear.'
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Selected Quadrant Drilldown */}
      {selectedQuadrant && (
        <div className="surface rounded-[20px] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 hairline-b pb-3.5">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="heading-apple text-[15px] text-primary">
                Quadrante:{' '}
                {QUADRANT_META.find((q) => q.key === selectedQuadrant)?.label}
              </span>
              <span className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-xs font-medium px-2.5 py-0.5 rounded-full surface-subtle text-secondary">
                {quadrantCourses.length}&nbsp;cursos
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedQuadrant(null)}
              className="tactile text-xs font-medium text-muted hover:text-primary underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Fechar quadrante
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto">
            {quadrantCourses.map(({ c, x, y }) => (
              <button
                key={c.coCurso}
                type="button"
                onClick={() => onOpenDrawer(c.coCurso)}
                className="tactile-card surface-subtle rounded-[12px] p-3 text-left hover:bg-[var(--bg-hover)] cursor-pointer min-w-0"
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="font-semibold text-xs text-primary truncate min-w-0">
                    {c.sigla} · {c.municipio} ({c.uf})
                  </span>
                  <span
                    className="tabular-num text-[11px] font-semibold whitespace-nowrap shrink-0"
                    style={{
                      color: y >= 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                    }}
                  >
                    {regMetric === 'pp'
                      ? fmtDeltaPp(y)
                      : `${y >= 0 ? '+' : ''}${fmtDec(y, 2)}\u00A0pt`}
                  </span>
                </div>
                <div className="tabular-num text-[11px] text-muted mt-1 truncate">
                  Δn {fmtDeltaPct(x)} ({c.edicoes['2025']?.avaliados}→
                  {c.edicoes['2026']?.avaliados}) · C{c.edicoes['2025']?.conceitoMec}→C
                  {c.edicoes['2026']?.conceitoMec}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selected Matrix Cell Drilldown */}
      {selectedCell && (
        <div className="surface rounded-[20px] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 hairline-b pb-3.5">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="heading-apple text-[15px] text-primary">
                Cursos na transição Conceito {selectedCell.c25}&nbsp;→&nbsp;Conceito{' '}
                {selectedCell.c26}
              </span>
              <span className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-xs font-medium px-2.5 py-0.5 rounded-full surface-subtle text-secondary">
                {cellCourses.length}&nbsp;cursos
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCell(null)}
              className="tactile text-xs font-medium text-muted hover:text-primary underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Fechar lista
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto">
            {cellCourses.map((c) => (
              <button
                key={c.coCurso}
                type="button"
                onClick={() => onOpenDrawer(c.coCurso)}
                className="tactile-card surface-subtle rounded-[12px] p-3 text-left hover:bg-[var(--bg-hover)] cursor-pointer min-w-0"
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="font-semibold text-xs text-primary truncate min-w-0">
                    {c.sigla} · {c.municipio} ({c.uf})
                  </span>
                  <span
                    className="tabular-num text-[11px] font-semibold whitespace-nowrap shrink-0"
                    style={{
                      color:
                        (c.delta25to26.pp ?? 0) >= 0
                          ? 'var(--delta-up-fg)'
                          : 'var(--delta-down-fg)',
                    }}
                  >
                    {fmtDeltaPp(c.delta25to26.pp)}
                  </span>
                </div>
                <div className="tabular-num text-[11px] text-muted mt-1 truncate">
                  25: {fmtPct(c.edicoes['2025']?.pctProficiencia)} (n={c.edicoes['2025']?.avaliados})
                  &nbsp;→&nbsp;26: {fmtPct(c.edicoes['2026']?.pctProficiencia)} (n=
                  {c.edicoes['2026']?.avaliados})
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Newcomers & Missing in 2026 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <div className="surface rounded-[20px] p-5 sm:p-6 space-y-4 min-w-0">
          <div className="min-w-0">
            <h3 className="heading-apple text-[15px] text-primary">
              Estreantes com Conceito em 2026 ({newcomers2026.length})
            </h3>
            <p className="text-xs text-muted mt-1">
              Cursos que receberam conceito em 2026 e não constavam com conceito em 2025
            </p>
          </div>
          <div
            className="divide-y max-h-64 overflow-y-auto"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {newcomers2026.map((c) => {
              const e26 = c.edicoes['2026']!;
              return (
                <button
                  key={c.coCurso}
                  type="button"
                  onClick={() => onOpenDrawer(c.coCurso)}
                  className="tactile w-full py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-[var(--bg-subtle)] px-2 rounded-[10px] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary truncate">
                      {c.sigla} · {c.municipio} ({c.uf})
                    </div>
                    <div className="text-[11px] text-muted truncate">{c.categoria}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="tabular-num text-xs text-secondary whitespace-nowrap">
                      {fmtPct(e26.pctProficiencia)} (n={fmtInt(e26.avaliados)})
                    </span>
                    <ConceptBadge conceito={e26.conceitoMec} compact />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="surface rounded-[20px] p-5 sm:p-6 space-y-4 min-w-0">
          <div className="min-w-0">
            <h3 className="heading-apple text-[15px] text-primary">
              Avaliados em 2025 sem Conceito em 2026 ({exited2026.length})
            </h3>
            <p className="text-xs text-muted mt-1">
              Cursos que passaram a Sem Conceito (SC) por &lt;&nbsp;4 participantes ou não constam
              em 2026
            </p>
          </div>
          <div
            className="divide-y max-h-64 overflow-y-auto"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {exited2026.map((c) => {
              const e25 = c.edicoes['2025']!;
              const e26 = c.edicoes['2026'];
              return (
                <button
                  key={c.coCurso}
                  type="button"
                  onClick={() => onOpenDrawer(c.coCurso)}
                  className="tactile w-full py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-[var(--bg-subtle)] px-2 rounded-[10px] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary truncate">
                      {c.sigla} · {c.municipio} ({c.uf})
                    </div>
                    <div className="tabular-num text-[11px] text-muted truncate">
                      2025: {fmtPct(e25.pctProficiencia)} (n={fmtInt(e25.avaliados)})
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                    <ConceptBadge conceito={e25.conceitoMec} compact />
                    <span className="text-xs text-muted">→</span>
                    <span className="badge-sc tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                      {e26 ? e26.statusConceito : 'Ausente\u00A026'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function MoversCard({
  title,
  subtitle,
  icon,
  items,
  onOpenDrawer,
}: {
  title: string;
  subtitle: string;
  icon: 'up' | 'down';
  items: CourseSummary[];
  onOpenDrawer: (coCurso: string) => void;
}) {
  return (
    <div className="surface rounded-[20px] overflow-hidden min-w-0">
      <div className="p-5 sm:p-6 hairline-b flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="heading-apple text-[15px] text-primary flex items-center gap-1.5">
            {icon === 'up' ? (
              <ArrowUpRight className="w-4 h-4 shrink-0" style={{ color: 'var(--delta-up-fg)' }} />
            ) : (
              <ArrowDownRight
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--delta-down-fg)' }}
              />
            )}
            <span className="truncate">{title}</span>
          </h2>
          <p className="text-xs text-muted mt-1">{subtitle}</p>
        </div>
      </div>

      <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
        {items.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted">
            Nenhum curso atende ao filtro mínimo de avaliados.
          </div>
        ) : (
          items.map((c, idx) => {
            const e25 = c.edicoes['2025']!;
            const e26 = c.edicoes['2026']!;
            const d = c.delta25to26;
            const isUp = (d.pp ?? 0) >= 0;
            return (
              <button
                key={c.coCurso}
                type="button"
                onClick={() => onOpenDrawer(c.coCurso)}
                className="tactile w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="tabular-num text-xs font-medium text-muted min-w-[20px] shrink-0">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary truncate">
                      {c.sigla} · {c.municipio} ({c.uf})
                    </div>
                    <div className="tabular-num text-[11px] text-muted mt-0.5 truncate">
                      {fmtPct(e25.pctProficiencia)}&nbsp;→&nbsp;{fmtPct(e26.pctProficiencia)} · n:{' '}
                      {e25.avaliados}→{e26.avaliados} ({fmtDeltaPct(d.nDiffPct)})
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="tabular-num text-[11px] text-muted hidden sm:inline whitespace-nowrap">
                    C{e25.conceitoMec}→C{e26.conceitoMec}
                  </span>
                  <span
                    className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-xs font-semibold px-2.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: isUp ? 'var(--delta-up-bg)' : 'var(--delta-down-bg)',
                      color: isUp ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                    }}
                  >
                    {fmtDeltaPp(d.pp)}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
