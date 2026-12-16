import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import type { AnalyticsSummary, CourseSummary, ThemeMode } from '../types/enamed';
import { fmtDeltaPct, fmtDeltaPp, fmtInt, fmtPct } from '../utils/format';
import { ChartCanvas } from './ui/ChartCanvas';
import { ConceptBadge } from './ui/ConceptBadge';

interface EvolutionViewProps {
  courses: CourseSummary[];
  analytics: AnalyticsSummary;
  theme: ThemeMode;
  onOpenDrawer: (coCurso: string) => void;
}

export function EvolutionView({
  courses,
  analytics,
  theme,
  onOpenDrawer,
}: EvolutionViewProps) {
  const [minPairN, setMinPairN] = useState(20);
  const [selectedCell, setSelectedCell] = useState<{ c25: number; c26: number } | null>(null);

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

  const scatterGroups = useMemo(() => {
    const subiu: { x: number; y: number; c: CourseSummary }[] = [];
    const manteve: { x: number; y: number; c: CourseSummary }[] = [];
    const caiu: { x: number; y: number; c: CourseSummary }[] = [];
    for (const c of pairedCourses) {
      const x = c.delta25to26.nDiffPct;
      const y = c.delta25to26.pp;
      const cd = c.delta25to26.conceitoDiff;
      if (x === null || y === null || cd === null) continue;
      // Clip extreme outlier x > 180% to keep scatter legible, or plot all
      const pt = { x, y, c };
      if (cd > 0) subiu.push(pt);
      else if (cd === 0) manteve.push(pt);
      else caiu.push(pt);
    }
    return { subiu, manteve, caiu };
  }, [pairedCourses]);

  const { matrix, summary, pairedTotal } = analytics.transitionMatrix;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-1">
          <p
            className="font-mono-num text-[11px] uppercase tracking-wider"
            style={{ color: 'var(--accent-ink)' }}
          >
            Série Longitudinal · 328 cursos pareados por CO_CURSO
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight">
            Evolução 2025 → 2026 e Efeito do Tamanho de Turma
          </h1>
          <p className="text-sm text-secondary leading-relaxed">
            Como os cursos de Medicina mudaram entre a primeira e a segunda edição do ENAMED — e
            por que a redução no número de concluintes avaliados acompanha os saltos de Conceito
            MEC.
          </p>
        </div>

        <div className="flex items-center gap-2.5 surface rounded-[8px] px-3 py-2">
          <label
            htmlFor="minPairNRange"
            className="text-[11px] font-mono-num uppercase text-muted whitespace-nowrap"
          >
            Mín. avaliados (25 &amp; 26):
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
          <span className="font-mono-num text-xs font-semibold w-7 text-right">{minPairN}</span>
        </div>
      </div>

      {/* Movers Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <MoversCard
          title="Maiores Altas (2025 → 2026)"
          subtitle={`Top 10 avanços em pontos percentuais · n ≥ ${minPairN} nos dois anos`}
          icon="up"
          items={topClimbers}
          onOpenDrawer={onOpenDrawer}
        />
        <MoversCard
          title="Maiores Quedas (2025 → 2026)"
          subtitle={`Top 10 recuos em pontos percentuais · n ≥ ${minPairN} nos dois anos`}
          icon="down"
          items={topDrops}
          onOpenDrawer={onOpenDrawer}
        />
      </div>

      {/* Transition Matrix + Cohort Shrinkage Scatter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 5x5 Matrix */}
        <div className="lg:col-span-5 surface rounded-[10px] p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-primary">
              Matriz de Transição de Conceitos MEC (25 → 26)
            </h2>
            <p className="text-xs text-muted mt-0.5">
              {pairedTotal} cursos com conceito nas duas edições · clique em uma célula para listar
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-center font-mono-num text-xs">
              <thead>
                <tr className="text-[11px] text-muted">
                  <th className="p-1.5 text-left font-normal">25 \ 26</th>
                  {[1, 2, 3, 4, 5].map((c6) => (
                    <th key={c6} className="p-1.5 font-semibold">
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
                      <td className="p-1.5 text-left font-semibold text-muted">C{c25}</td>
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
                              className={`w-full py-2 rounded-[5px] font-semibold transition-all ${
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

          <div className="grid grid-cols-3 gap-2 pt-1 text-center">
            <div className="surface-subtle rounded-[6px] p-2.5">
              <div className="text-[10px] font-mono-num uppercase text-muted">Subiram</div>
              <div
                className="font-mono-num text-base font-semibold mt-0.5"
                style={{ color: 'var(--delta-up-fg)' }}
              >
                {summary.subiu.count} ({fmtPct(summary.subiu.pct)})
              </div>
              <div className="font-mono-num text-[10px] text-muted mt-0.5">
                med. Δn: {fmtDeltaPct(summary.subiu.medianDeltaNPct)}
              </div>
            </div>
            <div className="surface-subtle rounded-[6px] p-2.5">
              <div className="text-[10px] font-mono-num uppercase text-muted">Mantiveram</div>
              <div className="font-mono-num text-base font-semibold text-primary mt-0.5">
                {summary.manteve.count} ({fmtPct(summary.manteve.pct)})
              </div>
              <div className="font-mono-num text-[10px] text-muted mt-0.5">
                med. Δn: {fmtDeltaPct(summary.manteve.medianDeltaNPct)}
              </div>
            </div>
            <div className="surface-subtle rounded-[6px] p-2.5">
              <div className="text-[10px] font-mono-num uppercase text-muted">Caíram</div>
              <div
                className="font-mono-num text-base font-semibold mt-0.5"
                style={{ color: 'var(--delta-down-fg)' }}
              >
                {summary.caiu.count} ({fmtPct(summary.caiu.pct)})
              </div>
              <div className="font-mono-num text-[10px] text-muted mt-0.5">
                med. Δn: {fmtDeltaPct(summary.caiu.medianDeltaNPct)}
              </div>
            </div>
          </div>
        </div>

        {/* Scatter: Δn% vs Δpp */}
        <div className="lg:col-span-7 surface rounded-[10px] p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-primary">
                Variação de Turma (Δn%) × Variação de Proficiência (Δ pp)
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Cada ponto é um curso (2025 → 2026) · clique em qualquer ponto para abrir o Raio-X
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono-num">
              <span className="inline-flex items-center gap-1 text-secondary">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: 'var(--c5-bar)' }}
                />
                Subiu
              </span>
              <span className="inline-flex items-center gap-1 text-secondary">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: 'var(--ink-muted)' }}
                />
                Manteve
              </span>
              <span className="inline-flex items-center gap-1 text-secondary">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: 'var(--c1-bar)' }}
                />
                Caiu
              </span>
            </div>
          </div>

          <ChartCanvas
            theme={theme}
            deps={[scatterGroups]}
            heightClass="h-72"
            ariaLabel="Gráfico de dispersão entre variação percentual de alunos avaliados e variação em pontos percentuais de proficiência"
            referenceLines={[
              { axis: 'x', value: 0, dashed: true },
              { axis: 'y', value: 0, dashed: true },
            ]}
            onPointClick={(dsIdx, ptIdx) => {
              const arr =
                dsIdx === 0
                  ? scatterGroups.subiu
                  : dsIdx === 1
                    ? scatterGroups.manteve
                    : scatterGroups.caiu;
              const target = arr[ptIdx];
              if (target) onOpenDrawer(target.c.coCurso);
            }}
            buildConfig={({ cssVar }) => ({
              type: 'scatter',
              data: {
                datasets: [
                  {
                    label: 'Subiu de Conceito',
                    data: scatterGroups.subiu.map((p) => ({ x: p.x, y: p.y })),
                    backgroundColor: cssVar('--c5-bar') + 'CC',
                    pointRadius: 4.5,
                    pointHoverRadius: 6.5,
                  },
                  {
                    label: 'Manteve Conceito',
                    data: scatterGroups.manteve.map((p) => ({ x: p.x, y: p.y })),
                    backgroundColor: cssVar('--ink-muted') + '99',
                    pointRadius: 3.5,
                    pointHoverRadius: 6,
                  },
                  {
                    label: 'Caiu de Conceito',
                    data: scatterGroups.caiu.map((p) => ({ x: p.x, y: p.y })),
                    backgroundColor: cssVar('--c1-bar') + 'CC',
                    pointRadius: 4.5,
                    pointHoverRadius: 6.5,
                  },
                ],
              },
              options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    callbacks: {
                      label: (ctx) => {
                        const arr =
                          ctx.datasetIndex === 0
                            ? scatterGroups.subiu
                            : ctx.datasetIndex === 1
                              ? scatterGroups.manteve
                              : scatterGroups.caiu;
                        const item = arr[ctx.dataIndex];
                        if (!item) return '';
                        const c = item.c;
                        return `${c.sigla} · ${c.municipio} (${c.uf}): Δn ${fmtDeltaPct(item.x)} | Δprof ${fmtDeltaPp(item.y)} (${c.edicoes['2025']?.conceitoMec}→${c.edicoes['2026']?.conceitoMec})`;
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
                      font: { family: 'Inter', size: 11 },
                    },
                    grid: { color: cssVar('--border-hairline') },
                    ticks: {
                      color: cssVar('--ink-secondary'),
                      font: { family: 'JetBrains Mono', size: 11 },
                      callback: (v) => `${v}%`,
                    },
                  },
                  y: {
                    title: {
                      display: true,
                      text: 'Variação de proficiência (Δ pp)',
                      color: cssVar('--ink-secondary'),
                      font: { family: 'Inter', size: 11 },
                    },
                    grid: { color: cssVar('--border-hairline') },
                    ticks: {
                      color: cssVar('--ink-secondary'),
                      font: { family: 'JetBrains Mono', size: 11 },
                      callback: (v) => `${Number(v) > 0 ? '+' : ''}${v} pp`,
                    },
                  },
                },
              },
            })}
          />

          <div className="surface-subtle rounded-[6px] px-3 py-2 text-[11px] text-secondary flex items-start gap-2">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-muted" />
            <span>
              Cursos que subiram de Conceito MEC tiveram redução mediana de{' '}
              <strong className="font-mono-num text-primary">
                {fmtDeltaPct(summary.subiu.medianDeltaNPct)}
              </strong>{' '}
              no total de avaliados, contra{' '}
              <strong className="font-mono-num text-primary">
                {fmtDeltaPct(summary.caiu.medianDeltaNPct)}
              </strong>{' '}
              nos que caíram — indicando que a variação de coorte entre edições deve ser lida
              junto ao delta de nota.
            </span>
          </div>
        </div>
      </div>

      {/* Selected Matrix Cell Drilldown */}
      {selectedCell && (
        <div className="surface rounded-[10px] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 hairline-b pb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold">
                Cursos na transição Conceito {selectedCell.c25} → Conceito {selectedCell.c26}
              </span>
              <span className="font-mono-num text-xs px-2 py-0.5 rounded surface-subtle text-secondary">
                {cellCourses.length} cursos
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCell(null)}
              className="text-xs text-muted hover:text-primary underline cursor-pointer"
            >
              Fechar lista
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-72 overflow-y-auto">
            {cellCourses.map((c) => (
              <button
                key={c.coCurso}
                type="button"
                onClick={() => onOpenDrawer(c.coCurso)}
                className="surface-subtle rounded-[6px] p-2.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-xs text-primary truncate">
                    {c.sigla} · {c.municipio} ({c.uf})
                  </span>
                  <span
                    className="font-mono-num text-[11px] font-semibold shrink-0"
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
                <div className="font-mono-num text-[11px] text-muted mt-1">
                  25: {fmtPct(c.edicoes['2025']?.pctProficiencia)} (n={c.edicoes['2025']?.avaliados}) →
                  26: {fmtPct(c.edicoes['2026']?.pctProficiencia)} (n={c.edicoes['2026']?.avaliados})
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Newcomers & Missing in 2026 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface rounded-[10px] p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold">
              Estreantes com Conceito em 2026 ({newcomers2026.length})
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Cursos que receberam conceito em 2026 e não constavam com conceito em 2025
            </p>
          </div>
          <div className="divide-y max-h-64 overflow-y-auto" style={{ borderColor: 'var(--border-hairline)' }}>
            {newcomers2026.map((c) => {
              const e26 = c.edicoes['2026']!;
              return (
                <button
                  key={c.coCurso}
                  type="button"
                  onClick={() => onOpenDrawer(c.coCurso)}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--bg-subtle)] px-1 rounded cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary truncate">
                      {c.sigla} · {c.municipio} ({c.uf})
                    </div>
                    <div className="text-[11px] text-muted truncate">{c.categoria}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num text-xs text-secondary">
                      {fmtPct(e26.pctProficiencia)} (n={fmtInt(e26.avaliados)})
                    </span>
                    <ConceptBadge conceito={e26.conceitoMec} compact />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="surface rounded-[10px] p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold">
              Avaliados em 2025 sem Conceito em 2026 ({exited2026.length})
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Cursos que passaram a Sem Conceito (SC) por &lt; 4 participantes ou não constam em 2026
            </p>
          </div>
          <div className="divide-y max-h-64 overflow-y-auto" style={{ borderColor: 'var(--border-hairline)' }}>
            {exited2026.map((c) => {
              const e25 = c.edicoes['2025']!;
              const e26 = c.edicoes['2026'];
              return (
                <button
                  key={c.coCurso}
                  type="button"
                  onClick={() => onOpenDrawer(c.coCurso)}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--bg-subtle)] px-1 rounded cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary truncate">
                      {c.sigla} · {c.municipio} ({c.uf})
                    </div>
                    <div className="text-[11px] text-muted truncate">
                      2025: {fmtPct(e25.pctProficiencia)} (n={fmtInt(e25.avaliados)})
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <ConceptBadge conceito={e25.conceitoMec} compact />
                    <span className="text-xs text-muted">→</span>
                    <span className="badge-sc font-mono-num text-[11px] px-2 py-0.5 rounded">
                      {e26 ? e26.statusConceito : 'Ausente 26'}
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
    <div className="surface rounded-[10px] overflow-hidden">
      <div className="p-4 sm:p-5 hairline-b flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-primary flex items-center gap-1.5">
            {icon === 'up' ? (
              <ArrowUpRight className="w-4 h-4" style={{ color: 'var(--delta-up-fg)' }} />
            ) : (
              <ArrowDownRight className="w-4 h-4" style={{ color: 'var(--delta-down-fg)' }} />
            )}
            {title}
          </h2>
          <p className="text-xs text-muted mt-0.5">{subtitle}</p>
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
                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono-num text-xs text-muted w-5 shrink-0">{idx + 1}.</span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary truncate">
                      {c.sigla} · {c.municipio} ({c.uf})
                    </div>
                    <div className="font-mono-num text-[11px] text-muted mt-0.5">
                      {fmtPct(e25.pctProficiencia)} → {fmtPct(e26.pctProficiencia)} · n:{' '}
                      {e25.avaliados} → {e26.avaliados} ({fmtDeltaPct(d.nDiffPct)})
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-num text-[11px] text-muted hidden sm:inline">
                    C{e25.conceitoMec}→C{e26.conceitoMec}
                  </span>
                  <span
                    className="font-mono-num text-xs font-semibold px-2 py-0.5 rounded"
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
