import { RotateCcw } from 'lucide-react';
import type { AnalyticsSummary, CourseSummary, EditionMode } from '../types/enamed';
import { activeYearForEdition, fmtDeltaPct, fmtDeltaPp, fmtInt, fmtPct } from '../utils/format';

interface KpiStripProps {
  edition: EditionMode;
  analytics: AnalyticsSummary;
  filteredCourses: CourseSummary[];
  isFiltered: boolean;
  onResetFilters: () => void;
}

export function KpiStrip({
  edition,
  analytics,
  filteredCourses,
  isFiltered,
  onResetFilters,
}: KpiStripProps) {
  const yr = activeYearForEdition(edition);
  const isCompare = edition === 'compare';
  const natYr = analytics.national[yr];
  const natDelta = analytics.national.delta25to26;

  // Compute slice KPIs dynamically when filtered, or exact national KPIs otherwise
  let avaliados = natYr.avaliados;
  let proficientes = natYr.proficientes;
  let cursosAvaliados = natYr.cursosAvaliados;
  let cursosSc = natYr.cursosSc + (yr === '2025' ? natYr.cursosSubJudice : 0);
  let pctPonderada = natYr.pctPonderada;
  let pctSimples = natYr.pctSimples;
  let c45 = natYr.cursosC4C5;
  let c5 = natYr.conceitosDist.find((d) => d.conceito === 5)?.count ?? 0;
  let c4 = natYr.conceitosDist.find((d) => d.conceito === 4)?.count ?? 0;
  let c12 = natYr.cursosC1C2;

  let sliceDeltaAvalPct: number | null = isCompare ? natDelta.avaliadosDiffPct : null;
  let sliceDeltaProfPct: number | null = isCompare ? natDelta.proficientesDiffPct : null;
  let sliceDeltaPp: number | null = isCompare ? natDelta.pctPonderadaPp : null;
  let sliceDeltaC45: number | null = isCompare ? natDelta.cursosC4C5Diff : null;

  if (isFiltered) {
    const withEd = filteredCourses.filter((c) => c.edicoes[yr]);
    const evalCourses = withEd.filter((c) => c.edicoes[yr]?.conceitoMec != null);
    cursosAvaliados = evalCourses.length;
    cursosSc = withEd.length - evalCourses.length;
    avaliados = evalCourses.reduce((acc, c) => acc + (c.edicoes[yr]?.avaliados || 0), 0);
    proficientes = evalCourses.reduce((acc, c) => acc + (c.edicoes[yr]?.proficientes || 0), 0);
    pctPonderada = avaliados > 0 ? Math.round((1000 * proficientes) / avaliados) / 10 : 0;
    pctSimples =
      evalCourses.length > 0
        ? Math.round(
            (10 *
              evalCourses.reduce(
                (acc, c) => acc + (c.edicoes[yr]?.pctProficiencia || 0),
                0,
              )) /
              evalCourses.length,
          ) / 10
        : 0;
    c5 = evalCourses.filter((c) => c.edicoes[yr]?.conceitoMec === 5).length;
    c4 = evalCourses.filter((c) => c.edicoes[yr]?.conceitoMec === 4).length;
    c45 = c5 + c4;
    c12 = evalCourses.filter((c) => {
      const cm = c.edicoes[yr]?.conceitoMec;
      return cm === 1 || cm === 2;
    }).length;

    if (isCompare) {
      const eval25 = filteredCourses.filter((c) => c.edicoes['2025']?.conceitoMec != null);
      const av25 = eval25.reduce((acc, c) => acc + (c.edicoes['2025']?.avaliados || 0), 0);
      const pr25 = eval25.reduce((acc, c) => acc + (c.edicoes['2025']?.proficientes || 0), 0);
      const pct25 = av25 > 0 ? (100 * pr25) / av25 : null;
      const c45_25 = eval25.filter((c) => {
        const cm = c.edicoes['2025']?.conceitoMec;
        return cm === 4 || cm === 5;
      }).length;
      sliceDeltaAvalPct = av25 > 0 ? Math.round((1000 * (avaliados - av25)) / av25) / 10 : null;
      sliceDeltaProfPct =
        pr25 > 0 ? Math.round((1000 * (proficientes - pr25)) / pr25) / 10 : null;
      sliceDeltaPp =
        pct25 !== null && avaliados > 0 ? Math.round((pctPonderada - pct25) * 10) / 10 : null;
      sliceDeltaC45 = c45 - c45_25;
    }
  }

  const pctC45 = cursosAvaliados > 0 ? Math.round((1000 * c45) / cursosAvaliados) / 10 : 0;

  return (
    <section aria-label="Indicadores gerais do recorte" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-secondary">
          <span className="font-mono-num text-[11px] uppercase tracking-wider text-muted">
            {isCompare ? 'Edição 2026 vs. 2025' : `Edição ${yr}`}
          </span>
          <span className="text-muted">·</span>
          <span>
            {isFiltered ? (
              <strong className="font-medium" style={{ color: 'var(--accent-ink)' }}>
                Recorte filtrado ({fmtInt(cursosAvaliados)} cursos com conceito)
              </strong>
            ) : (
              <span>Panorama Brasil · Concluintes de Medicina</span>
            )}
          </span>
        </div>
        {isFiltered && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer hover:underline"
            style={{ color: 'var(--accent-ink)' }}
          >
            <RotateCcw className="w-3 h-3" />
            Restaurar panorama Brasil
          </button>
        )}
      </div>

      {/* Single flat 4-cell KPI strip with 1px hairlines, ZERO gradients */}
      <div
        className="grid grid-cols-2 lg:grid-cols-4 rounded-[10px] overflow-hidden surface"
      >
        {/* Cell 1 */}
        <div className="p-4 hairline-r hairline-b lg:border-b-0">
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-muted">
            Concluintes Avaliados
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
            <span className="font-mono-num text-2xl font-semibold text-primary">
              {fmtInt(avaliados)}
            </span>
            {isCompare && sliceDeltaAvalPct !== null && (
              <DeltaPill value={fmtDeltaPct(sliceDeltaAvalPct)} positive={sliceDeltaAvalPct >= 0} neutralWarn={sliceDeltaAvalPct < -20} />
            )}
          </div>
          <div className="text-xs text-muted mt-1">
            em <span className="font-mono-num text-primary">{fmtInt(cursosAvaliados)}</span> cursos
            {cursosSc > 0 ? ` · ${cursosSc} SC/susp.` : ''}
          </div>
        </div>

        {/* Cell 2 */}
        <div className="p-4 lg:border-r hairline-b lg:border-b-0" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-muted">
            Concluintes Proficientes
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
            <span className="font-mono-num text-2xl font-semibold text-primary">
              {fmtInt(proficientes)}
            </span>
            {isCompare && sliceDeltaProfPct !== null && (
              <DeltaPill value={fmtDeltaPct(sliceDeltaProfPct)} positive={sliceDeltaProfPct >= 0} />
            )}
          </div>
          <div className="text-xs text-muted mt-1">nota TRI ≥ 60,0 · padrão INEP</div>
        </div>

        {/* Cell 3 */}
        <div className="p-4 hairline-r">
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-muted">
            Proficiência {isFiltered ? 'do Recorte' : 'Nacional'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
            <span
              className="font-mono-num text-2xl font-semibold"
              style={{ color: 'var(--accent-ink)' }}
            >
              {fmtPct(pctPonderada)}
            </span>
            {isCompare && sliceDeltaPp !== null && (
              <DeltaPill value={fmtDeltaPp(sliceDeltaPp)} positive={sliceDeltaPp >= 0} />
            )}
          </div>
          <div className="text-xs text-muted mt-1">
            ponderada · simples:{' '}
            <span className="font-mono-num text-secondary">{fmtPct(pctSimples)}</span>
          </div>
        </div>

        {/* Cell 4 */}
        <div className="p-4">
          <div className="text-[11px] font-mono-num uppercase tracking-wider text-muted">
            Cursos Conceito 4 ou 5
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
            <span className="font-mono-num text-2xl font-semibold text-primary">
              {fmtInt(c45)}
            </span>
            <span className="font-mono-num text-xs text-secondary">({fmtPct(pctC45)})</span>
            {isCompare && sliceDeltaC45 !== null && sliceDeltaC45 !== 0 && (
              <DeltaPill
                value={`${sliceDeltaC45 > 0 ? '+' : ''}${sliceDeltaC45}`}
                positive={sliceDeltaC45 >= 0}
              />
            )}
          </div>
          <div className="text-xs text-muted mt-1 font-mono-num">
            {c5} C5 · {c4} C4 · {c12} C1–C2
          </div>
        </div>
      </div>
    </section>
  );
}

function DeltaPill({
  value,
  positive,
  neutralWarn = false,
}: {
  value: string;
  positive: boolean;
  neutralWarn?: boolean;
}) {
  const style = neutralWarn
    ? { backgroundColor: 'var(--warn-bg)', color: 'var(--warn-fg)' }
    : positive
      ? { backgroundColor: 'var(--delta-up-bg)', color: 'var(--delta-up-fg)' }
      : { backgroundColor: 'var(--delta-down-bg)', color: 'var(--delta-down-fg)' };
  return (
    <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded font-medium" style={style}>
      {value}
    </span>
  );
}
