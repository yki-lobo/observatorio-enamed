import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { BRAZIL_UF_SHAPES, MAP_VIEWBOX } from '../data/brazilMapPaths';
import type { AnalyticsSummary, EditionMode, Region, StateSummary } from '../types/enamed';
import {
  activeYearForEdition,
  fmtDeltaPp,
  fmtInt,
  fmtPct,
  REGION_LABELS,
} from '../utils/format';

interface MapStatesViewProps {
  states: StateSummary[];
  analytics: AnalyticsSummary;
  edition: EditionMode;
  onSelectUfInRanking: (uf: string) => void;
}

export function MapStatesView({
  states,
  analytics,
  edition,
  onSelectUfInRanking,
}: MapStatesViewProps) {
  const [method, setMethod] = useState<'weighted' | 'simple'>('weighted');
  const [regionFilter, setRegionFilter] = useState<'all' | Region>('all');
  const [minCourses, setMinCourses] = useState(1);
  const [hoveredUf, setHoveredUf] = useState<string | null>(null);
  const [selectedUf, setSelectedUf] = useState<string | null>(null);

  const yr = activeYearForEdition(edition);
  const isCompare = edition === 'compare';
  const natAvg =
    method === 'weighted'
      ? analytics.national[yr].pctPonderada
      : analytics.national[yr].pctSimples;

  const stateByUf = useMemo(() => {
    const map: Record<string, StateSummary> = {};
    for (const s of states) map[s.uf] = s;
    return map;
  }, [states]);

  const sortedStates = useMemo(() => {
    return [...states]
      .filter((s) => {
        if (regionFilter !== 'all' && s.regiao !== regionFilter) return false;
        return s[yr].cursosAvaliados >= minCourses;
      })
      .sort((a, b) => {
        const va = (method === 'weighted' ? a[yr].pctPonderada : a[yr].pctSimples) ?? -1;
        const vb = (method === 'weighted' ? b[yr].pctPonderada : b[yr].pctSimples) ?? -1;
        if (vb !== va) return vb - va;
        return b[yr].avaliados - a[yr].avaliados;
      });
  }, [states, yr, method, regionFilter, minCourses]);

  // Quantile/semantic thresholds for sequential Teal scale
  const getFillVar = (uf: string): string => {
    const s = stateByUf[uf];
    if (!s) return 'var(--map-s0)';
    if (regionFilter !== 'all' && s.regiao !== regionFilter) return 'var(--map-s0)';
    const val = method === 'weighted' ? s[yr].pctPonderada : s[yr].pctSimples;
    if (val === null) return 'var(--map-s0)';
    if (val >= 82) return 'var(--map-s5)';
    if (val >= 75) return 'var(--map-s4)';
    if (val >= 67) return 'var(--map-s3)';
    if (val >= 58) return 'var(--map-s2)';
    return 'var(--map-s1)';
  };

  const inspectUf = hoveredUf || selectedUf;
  const inspectState = inspectUf ? stateByUf[inspectUf] : null;
  const inspectVal = inspectState
    ? method === 'weighted'
      ? inspectState[yr].pctPonderada
      : inspectState[yr].pctSimples
    : null;
  const inspectDelta = inspectState
    ? method === 'weighted'
      ? inspectState.delta25to26.ppPonderada
      : inspectState.delta25to26.ppSimples
    : null;

  return (
    <div className="space-y-6">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-1">
          <p
            className="font-mono-num text-[11px] uppercase tracking-wider"
            style={{ color: 'var(--accent-ink)' }}
          >
            Distribuição Territorial · 27 Unidades Federativas
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight">
            Mapa &amp; Ranking por Estado ({isCompare ? '2026 vs. 2025' : yr})
          </h1>
          <p className="text-sm text-secondary">
            Explore a proficiência médica por UF com alternância explícita entre média ponderada
            por concluinte e média simples por curso.
          </p>
        </div>

        <div className="seg-group" role="group" aria-label="Metodologia de média por estado">
          <button
            type="button"
            onClick={() => setMethod('weighted')}
            className={`seg-btn ${method === 'weighted' ? 'active' : ''}`}
          >
            Ponderada (Concluintes)
          </button>
          <button
            type="button"
            onClick={() => setMethod('simple')}
            className={`seg-btn ${method === 'simple' ? 'active' : ''}`}
          >
            Simples (Cursos)
          </button>
        </div>
      </div>

      {/* Explicit Methodology Note (Guardrail 03) */}
      <div className="surface-subtle rounded-[8px] px-3.5 py-2.5 text-xs text-secondary">
        {method === 'weighted' ? (
          <>
            <strong className="text-primary">Ponderada por concluinte:</strong> soma todos os
            concluintes proficientes da UF dividida por todos os concluintes avaliados na UF (evita
            que um curso de 20 alunos tenha o mesmo peso que um de 180). Média Brasil:{' '}
            <span className="font-mono-num font-semibold text-primary">{fmtPct(natAvg)}</span>.
          </>
        ) : (
          <>
            <strong className="text-primary">Simples por curso:</strong> média aritmética das
            porcentagens de cada curso avaliado na UF. Útil para avaliar a instituição típica, porém
            mais sensível a turmas pequenas. Média Brasil:{' '}
            <span className="font-mono-num font-semibold text-primary">{fmtPct(natAvg)}</span>.
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: SVG Choropleth Map */}
        <div className="lg:col-span-5 surface rounded-[10px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-primary">Mapa do Brasil (UF)</h2>
            <div className="flex flex-wrap gap-1">
              {(['all', 'N', 'NE', 'CO', 'SE', 'S'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegionFilter(r)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono-num cursor-pointer border transition-colors ${
                    regionFilter === r
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                      : 'border-[var(--border-hairline)] text-muted hover:text-primary'
                  }`}
                >
                  {r === 'all' ? 'BR' : r}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <svg
              viewBox={MAP_VIEWBOX}
              className="w-full h-auto select-none"
              role="img"
              aria-label="Mapa coroplético do Brasil por proficiência no ENAMED"
            >
              {BRAZIL_UF_SHAPES.map((shape) => {
                const isActive =
                  hoveredUf === shape.uf || selectedUf === shape.uf;
                const s = stateByUf[shape.uf];
                const inReg = regionFilter === 'all' || s?.regiao === regionFilter;
                return (
                  <g key={shape.uf}>
                    <path
                      d={shape.d}
                      fill={getFillVar(shape.uf)}
                      stroke={isActive ? 'var(--ink-primary)' : 'var(--bg-surface)'}
                      strokeWidth={isActive ? 1.8 : 0.9}
                      opacity={inReg ? 1 : 0.35}
                      className="cursor-pointer transition-opacity duration-150"
                      onMouseEnter={() => setHoveredUf(shape.uf)}
                      onMouseLeave={() => setHoveredUf(null)}
                      onClick={() =>
                        setSelectedUf((prev) => (prev === shape.uf ? null : shape.uf))
                      }
                    />
                  </g>
                );
              })}

              {/* Leader lines & Labels rendered cleanly above all polygons */}
              {BRAZIL_UF_SHAPES.map((shape) => {
                const s = stateByUf[shape.uf];
                const inReg = regionFilter === 'all' || s?.regiao === regionFilter;
                const val = s ? (method === 'weighted' ? s[yr].pctPonderada : s[yr].pctSimples) : null;
                const darkFill = val !== null && val >= 75 && inReg;
                return (
                  <g key={`lbl-${shape.uf}`} className="pointer-events-none" opacity={inReg ? 1 : 0.35}>
                    {shape.leaderTo && (
                      <line
                        x1={shape.leaderTo[0]}
                        y1={shape.leaderTo[1]}
                        x2={shape.labelX - 9}
                        y2={shape.labelY}
                        stroke="var(--ink-muted)"
                        strokeWidth={0.75}
                      />
                    )}
                    {shape.uf === 'DF' && (
                      <rect
                        x={shape.labelX - 10}
                        y={shape.labelY - 7}
                        width={20}
                        height={14}
                        rx={3}
                        fill="var(--bg-surface)"
                        stroke="var(--border-strong)"
                        strokeWidth={0.6}
                      />
                    )}
                    <text
                      x={shape.labelX}
                      y={shape.labelY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="9.5"
                      fontFamily="'JetBrains Mono', monospace"
                      fontWeight="600"
                      fill={
                        shape.leaderTo
                          ? 'var(--ink-primary)'
                          : darkFill
                            ? '#FFFFFF'
                            : 'var(--ink-primary)'
                      }
                    >
                      {shape.uf}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Monochromatic Scale Legend */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 h-2 rounded overflow-hidden">
              {['--map-s1', '--map-s2', '--map-s3', '--map-s4', '--map-s5'].map((v) => (
                <div
                  key={v}
                  className="flex-1 h-full"
                  style={{ backgroundColor: `var(${v})` }}
                />
              ))}
            </div>
            <div className="flex justify-between font-mono-num text-[10px] text-muted">
              <span>&lt;58%</span>
              <span>58–66%</span>
              <span>67–74%</span>
              <span>75–81%</span>
              <span>≥82%</span>
            </div>
          </div>

          {/* Hover / Selected UF Detail Card */}
          {inspectState ? (
            <div className="surface-subtle rounded-[8px] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-sm text-primary">
                    {inspectState.ufNome} ({inspectState.uf})
                  </span>
                  <span className="font-mono-num text-[11px] text-muted ml-2">
                    {REGION_LABELS[inspectState.regiao]}
                  </span>
                </div>
                <span
                  className="font-mono-num text-base font-semibold"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  {fmtPct(inspectVal)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-[11px] text-secondary">
                <span>
                  {inspectState[yr].cursosAvaliados} cursos · {fmtInt(inspectState[yr].avaliados)}{' '}
                  avaliados
                </span>
                {isCompare && inspectDelta !== null && (
                  <span
                    style={{
                      color:
                        inspectDelta >= 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                    }}
                  >
                    25→26: {fmtDeltaPp(inspectDelta)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onSelectUfInRanking(inspectState.uf)}
                className="w-full py-1.5 px-3 rounded-[6px] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--accent-primary)', color: '#FFFFFF' }}
              >
                <span>Ver cursos de {inspectState.uf} no Ranking</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="surface-subtle rounded-[8px] p-3 text-xs text-muted text-center">
              Passe o cursor ou clique em um estado no mapa para detalhar ou filtrar o Ranking.
            </div>
          )}
        </div>

        {/* Right: State Ranking Table */}
        <div className="lg:col-span-7 surface rounded-[10px] overflow-hidden">
          <div className="p-4 hairline-b flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-primary">
                Ranking Estadual ({sortedStates.length} UFs)
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Clique em qualquer linha para abrir os cursos do estado no Ranking
              </p>
            </div>
            <div className="flex items-center gap-2 surface-subtle px-2.5 py-1 rounded-[6px]">
              <label
                htmlFor="minUfCourses"
                className="text-[11px] font-mono-num text-muted whitespace-nowrap"
              >
                Mín. cursos:
              </label>
              <input
                id="minUfCourses"
                type="range"
                min={1}
                max={15}
                value={minCourses}
                onChange={(e) => setMinCourses(Number(e.target.value))}
                className="w-20 ds-range cursor-pointer"
              />
              <span className="font-mono-num text-xs font-semibold w-5 text-right">
                {minCourses}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="hairline-b surface-subtle text-[11px] font-mono-num uppercase tracking-wider text-muted">
                  <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                  <th className="py-2.5 px-2">UF</th>
                  <th className="py-2.5 px-3">Proficiência</th>
                  {isCompare && <th className="py-2.5 px-2 text-right">Δ 25→26</th>}
                  <th className="py-2.5 px-2 text-right">Cursos</th>
                  <th className="py-2.5 px-2 text-right hidden sm:table-cell">Avaliados</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">vs. Brasil</th>
                </tr>
              </thead>
              <tbody className="divide-y text-sm" style={{ borderColor: 'var(--border-hairline)' }}>
                {sortedStates.map((s, idx) => {
                  const st = s[yr];
                  const val = method === 'weighted' ? st.pctPonderada : st.pctSimples;
                  const diffNat = val !== null ? Math.round((val - natAvg) * 10) / 10 : null;
                  const delta =
                    method === 'weighted' ? s.delta25to26.ppPonderada : s.delta25to26.ppSimples;
                  const isSpot = hoveredUf === s.uf || selectedUf === s.uf;

                  return (
                    <tr
                      key={s.uf}
                      onMouseEnter={() => setHoveredUf(s.uf)}
                      onMouseLeave={() => setHoveredUf(null)}
                      onClick={() => onSelectUfInRanking(s.uf)}
                      className="rank-row cursor-pointer"
                      style={{
                        backgroundColor: isSpot ? 'var(--bg-subtle)' : undefined,
                      }}
                    >
                      <td className="py-2.5 pl-4 pr-2 font-mono-num text-xs text-muted">
                        {idx + 1}º
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="font-mono-num text-xs font-semibold text-primary">
                          {s.uf}
                        </div>
                        <div className="text-[11px] text-muted hidden sm:block">{s.ufNome}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono-num text-xs font-semibold w-12">
                            {fmtPct(val)}
                          </span>
                          {val !== null && (
                            <div className="bar-track flex-1 min-w-[70px] max-w-[140px] hidden sm:block">
                              <div
                                className="h-full rounded-[3px]"
                                style={{
                                  width: `${val}%`,
                                  backgroundColor:
                                    (diffNat ?? 0) >= 0
                                      ? 'var(--accent-primary)'
                                      : 'var(--border-strong)',
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </td>
                      {isCompare && (
                        <td
                          className="py-2.5 px-2 text-right font-mono-num text-xs"
                          style={{
                            color:
                              (delta ?? 0) >= 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                          }}
                        >
                          {fmtDeltaPp(delta)}
                        </td>
                      )}
                      <td className="py-2.5 px-2 text-right font-mono-num text-xs text-secondary">
                        {st.cursosAvaliados}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-xs text-secondary hidden sm:table-cell">
                        {fmtInt(st.avaliados)}
                      </td>
                      <td
                        className="py-2.5 pl-2 pr-4 text-right font-mono-num text-xs"
                        style={{
                          color:
                            (diffNat ?? 0) >= 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                        }}
                      >
                        {fmtDeltaPp(diffNat)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
