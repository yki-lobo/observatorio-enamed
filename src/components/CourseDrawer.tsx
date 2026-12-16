import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Plus, Star, X } from 'lucide-react';
import type {
  AnalyticsSummary,
  CourseDetail,
  CourseSummary,
  EditionMode,
  EditionYear,
  ThemeMode,
} from '../types/enamed';
import {
  activeYearForEdition,
  AREAS_2025_LABELS,
  AREAS_2026_LABELS,
  fmtDec,
  fmtDeltaPct,
  fmtDeltaPp,
  fmtInt,
  fmtPct,
} from '../utils/format';
import { ChartCanvas } from './ui/ChartCanvas';
import { ConceptBadge } from './ui/ConceptBadge';

interface CourseDrawerProps {
  course: CourseSummary | null;
  detail: CourseDetail | undefined;
  detailsLoading: boolean;
  analytics: AnalyticsSummary;
  edition: EditionMode;
  theme: ThemeMode;
  isFavorite: boolean;
  isCompared: boolean;
  onToggleFavorite: (coCurso: string) => void;
  onToggleCompare: (coCurso: string) => void;
  onClose: () => void;
}

export function CourseDrawer({
  course,
  detail,
  detailsLoading,
  analytics,
  edition,
  theme,
  isFavorite,
  isCompared,
  onToggleFavorite,
  onToggleCompare,
  onClose,
}: CourseDrawerProps) {
  const [drawerYear, setDrawerYear] = useState<EditionYear>(activeYearForEdition(edition));

  useEffect(() => {
    if (!course) return;
    const preferred = activeYearForEdition(edition);
    if (course.edicoes[preferred]) {
      setDrawerYear(preferred);
    } else if (course.edicoes['2026']) {
      setDrawerYear('2026');
    } else {
      setDrawerYear('2025');
    }
  }, [course, edition]);

  useEffect(() => {
    if (!course) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [course, onClose]);

  if (!course) return null;

  const has2025 = Boolean(course.edicoes['2025']);
  const has2026 = Boolean(course.edicoes['2026']);
  const ed = course.edicoes[drawerYear] || course.edicoes['2026'] || course.edicoes['2025']!;
  const effectiveYear: EditionYear = course.edicoes[drawerYear]
    ? drawerYear
    : has2026
      ? '2026'
      : '2025';
  const delta = course.delta25to26;

  const microCohort =
    effectiveYear === '2025' ? detail?.['2025'] : detail?.['2026']?.concluintes;
  const quartanistasCohort = detail?.['2026']?.quartanistas;
  const natHistPct = analytics.national[effectiveYear].hist20Pct;
  const natAreas =
    effectiveYear === '2025'
      ? analytics.areas.areas2025
      : analytics.areas.areas2026Concluintes;
  const areaLabels = effectiveYear === '2025' ? AREAS_2025_LABELS : AREAS_2026_LABELS;

  const courseHistPct = microCohort
    ? microCohort.hist20.map((cnt) =>
        microCohort.totalMicro > 0 ? Math.round((10000 * cnt) / microCohort.totalMicro) / 100 : 0,
      )
    : [];

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`Raio-X ${course.sigla}`}>
      <div className="drawer-backdrop absolute inset-0" onClick={onClose} />
      <aside
        className="absolute right-0 top-0 bottom-0 w-full max-w-xl surface overflow-y-auto p-5 sm:p-6 space-y-5"
        style={{ boxShadow: '-8px 0 28px rgba(0, 0, 0, 0.14)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 hairline-b pb-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-editorial text-2xl font-semibold tracking-tight">
                {course.sigla} · {course.municipio} ({course.uf})
              </h2>
              <ConceptBadge conceito={ed.conceitoMec} status={ed.statusConceito} prefix="Conceito" />
              {course.cebas && (
                <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded surface-subtle text-secondary">
                  CEBAS
                </span>
              )}
            </div>
            <p className="text-xs text-secondary leading-snug">{course.nomeIes}</p>
            <p className="font-mono-num text-[11px] text-muted">
              CO_CURSO: {course.coCurso} · CO_IES: {course.coIes} · {course.categoria} ·{' '}
              {course.orgAcademica}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[6px] surface-subtle text-secondary hover:text-primary cursor-pointer shrink-0"
            aria-label="Fechar Raio-X"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action & Year Toggle Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="seg-group">
            <button
              type="button"
              disabled={!has2025}
              onClick={() => setDrawerYear('2025')}
              className={`seg-btn ${effectiveYear === '2025' ? 'active' : ''} ${
                !has2025 ? 'opacity-40 cursor-not-allowed' : ''
              }`}
            >
              2025 {course.edicoes['2025']?.conceitoMec ? `(C${course.edicoes['2025'].conceitoMec})` : ''}
            </button>
            <button
              type="button"
              disabled={!has2026}
              onClick={() => setDrawerYear('2026')}
              className={`seg-btn ${effectiveYear === '2026' ? 'active' : ''} ${
                !has2026 ? 'opacity-40 cursor-not-allowed' : ''
              }`}
            >
              2026 {course.edicoes['2026']?.conceitoMec ? `(C${course.edicoes['2026'].conceitoMec})` : ''}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(course.coCurso)}
              className="surface px-2.5 py-1.5 rounded-[6px] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-subtle)]"
            >
              <Star
                className="w-3.5 h-3.5"
                style={{
                  color: isFavorite ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                  fill: isFavorite ? 'var(--accent-primary)' : 'none',
                }}
              />
              <span>{isFavorite ? 'Favoritado' : 'Favoritar'}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleCompare(course.coCurso)}
              className="px-2.5 py-1.5 rounded-[6px] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer border transition-colors"
              style={
                isCompared
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-ink)',
                      borderColor: 'var(--accent-primary)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-primary)',
                      borderColor: 'var(--border-hairline)',
                    }
              }
            >
              {isCompared ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{isCompared ? 'Na comparação' : 'Comparar'}</span>
            </button>
          </div>
        </div>

        {/* Core Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="surface-subtle rounded-[8px] p-3">
            <div className="text-[10px] font-mono-num uppercase text-muted">Proficiência</div>
            <div
              className="font-mono-num text-xl font-semibold mt-0.5"
              style={{ color: 'var(--accent-ink)' }}
            >
              {fmtPct(ed.pctProficiencia)}
            </div>
            <div className="font-mono-num text-[10px] text-muted mt-0.5">
              {delta.pp !== null ? `25→26: ${fmtDeltaPp(delta.pp)}` : `Ano ${effectiveYear}`}
            </div>
          </div>

          <div className="surface-subtle rounded-[8px] p-3">
            <div className="text-[10px] font-mono-num uppercase text-muted">Avaliados (n)</div>
            <div className="font-mono-num text-xl font-semibold mt-0.5">
              {fmtInt(ed.avaliados)}
            </div>
            <div className="font-mono-num text-[10px] text-muted mt-0.5">
              {ed.proficientes !== null ? `${fmtInt(ed.proficientes)} prof.` : '—'} · part.{' '}
              {fmtPct(ed.taxaParticipacao, 0)}
            </div>
          </div>

          <div className="surface-subtle rounded-[8px] p-3">
            <div className="text-[10px] font-mono-num uppercase text-muted">Nota Mediana</div>
            <div className="font-mono-num text-xl font-semibold mt-0.5">
              {fmtDec(ed.notaMediana)}
            </div>
            <div className="font-mono-num text-[10px] text-muted mt-0.5">
              Média {fmtDec(ed.notaMedia)} · IQR {fmtDec(ed.iqr)}
            </div>
          </div>

          <div className="surface-subtle rounded-[8px] p-3">
            <div className="text-[10px] font-mono-num uppercase text-muted">Posição &amp; IC95</div>
            <div className="font-mono-num text-xl font-semibold mt-0.5">
              {ed.rankNacional ? `#${ed.rankNacional}` : '—'}
            </div>
            <div className="font-mono-num text-[10px] text-muted mt-0.5">
              {ed.rankUf ? `#${ed.rankUf} ${course.uf}` : 'Sem rank'} · IC95≥
              {fmtPct(ed.wilsonLower95)}
            </div>
          </div>
        </div>

        {/* Transparent Statistical & Cohort Warnings */}
        {ed.statusConceito === 'sub_judice' && (
          <div
            className="rounded-[6px] px-3 py-2.5 text-xs leading-relaxed flex items-start gap-2"
            style={{
              backgroundColor: 'var(--warn-bg)',
              color: 'var(--warn-fg)',
              border: '1px solid var(--warn-border)',
            }}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              <strong>Sub judice (2025):</strong> o Conceito Enade de 2025 deste curso foi suspenso
              por decisão judicial na planilha oficial do INEP. Os gráficos abaixo refletem apenas os
              microdados brutos de participantes presentes.
            </span>
          </div>
        )}

        {ed.avaliados !== null && ed.avaliados < 30 && (
          <div
            className="rounded-[6px] px-3 py-2.5 text-xs leading-relaxed flex items-start gap-2"
            style={{
              backgroundColor: 'var(--warn-bg)',
              color: 'var(--warn-fg)',
              border: '1px solid var(--warn-border)',
            }}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              <strong>Amostra pequena (n = {ed.avaliados}):</strong> turmas com menos de 30
              concluintes avaliados apresentam maior variabilidade estatística (limite inferior do IC
              Wilson 95%: <span className="font-mono-num font-semibold">{fmtPct(ed.wilsonLower95)}</span>).
            </span>
          </div>
        )}

        {delta.alertaEncolhimento && (
          <div
            className="rounded-[6px] px-3 py-2.5 text-xs leading-relaxed flex items-start gap-2"
            style={{
              backgroundColor: 'var(--warn-bg)',
              color: 'var(--warn-fg)',
              border: '1px solid var(--warn-border)',
            }}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              <strong>Redução acentuada de turma:</strong> os concluintes avaliados passaram de{' '}
              <span className="font-mono-num font-semibold">{course.edicoes['2025']?.avaliados}</span>{' '}
              (2025) para{' '}
              <span className="font-mono-num font-semibold">{course.edicoes['2026']?.avaliados}</span>{' '}
              (2026), variação de{' '}
              <span className="font-mono-num font-semibold">{fmtDeltaPct(delta.nDiffPct)}</span>.
            </span>
          </div>
        )}

        {effectiveYear === '2026' && course.coorteEstimadaRuido && (
          <div className="surface-subtle rounded-[6px] px-3 py-2 text-[11px] text-secondary">
            <strong>Transparência de coorte (microdados 2026):</strong> nos registros brutos do
            arquivo de provas deste curso, o campo <code className="font-mono-num">NU_ANO_CURSO</code>{' '}
            diverge em mais de 3 registros do total oficial de concluintes da planilha MEC. Os
            indicadores principais seguem a planilha oficial do INEP.
          </div>
        )}

        {/* Histogram + Percentiles */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-mono-num uppercase tracking-wider text-muted">
                Histograma de Notas ({effectiveYear}) vs. Brasil
              </h3>
              <p className="text-[11px] text-secondary mt-0.5">
                Barras = turma de concluintes · linha = curva nacional ({effectiveYear}) · corte
                60,0
              </p>
            </div>
          </div>

          {detailsLoading && !microCohort ? (
            <div className="surface-subtle rounded-[8px] h-52 flex items-center justify-center text-xs text-muted">
              Carregando microdados do curso...
            </div>
          ) : microCohort ? (
            <>
              <ChartCanvas
                theme={theme}
                deps={[course.coCurso, effectiveYear, microCohort]}
                heightClass="h-52"
                ariaLabel={`Histograma de notas de ${course.sigla} em ${effectiveYear}`}
                referenceLines={[{ axis: 'x', value: 12, label: 'Corte 60,0', dashed: true }]}
                buildConfig={({ cssVar }) => ({
                  type: 'bar',
                  data: {
                    labels: Array.from({ length: 20 }, (_, i) => `${i * 5}`),
                    datasets: [
                      {
                        type: 'line',
                        label: 'Brasil (%)',
                        data: natHistPct,
                        borderColor: cssVar('--ink-secondary'),
                        borderWidth: 1.5,
                        borderDash: [4, 3],
                        pointRadius: 0,
                        tension: 0.25,
                      },
                      {
                        type: 'bar',
                        label: `${course.sigla} (%)`,
                        data: courseHistPct,
                        backgroundColor: courseHistPct.map((_, idx) =>
                          idx >= 12 ? cssVar('--accent-primary') + 'CC' : cssVar('--border-strong'),
                        ),
                        borderRadius: 3,
                        barPercentage: 0.85,
                      },
                    ],
                  },
                  options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        display: true,
                        position: 'top',
                        align: 'end',
                        labels: {
                          color: cssVar('--ink-secondary'),
                          boxWidth: 10,
                          font: { family: 'JetBrains Mono', size: 10 },
                        },
                      },
                      tooltip: {
                        callbacks: {
                          title: (items) => {
                            const i = items[0].dataIndex;
                            return `Faixa ${i * 5}–${i * 5 + 5} pontos`;
                          },
                          label: (item) => `${item.dataset.label}: ${fmtPct(Number(item.raw))}`,
                        },
                      },
                    },
                    scales: {
                      x: {
                        grid: { display: false },
                        ticks: {
                          color: cssVar('--ink-muted'),
                          font: { family: 'JetBrains Mono', size: 9 },
                        },
                      },
                      y: {
                        beginAtZero: true,
                        grid: { color: cssVar('--border-hairline') },
                        ticks: {
                          color: cssVar('--ink-muted'),
                          font: { family: 'JetBrains Mono', size: 10 },
                          callback: (v) => `${v}%`,
                        },
                      },
                    },
                  },
                })}
              />

              {/* Percentiles Strip */}
              <div className="grid grid-cols-5 gap-1.5 text-center">
                {[
                  { k: 'P10', v: microCohort.p10 },
                  { k: 'P25', v: microCohort.p25 },
                  { k: 'Mediana', v: microCohort.p50, highlight: true },
                  { k: 'P75', v: microCohort.p75 },
                  { k: 'P90', v: microCohort.p90 },
                ].map((p) => (
                  <div key={p.k} className="surface-subtle rounded-[6px] py-2 px-1">
                    <div className="font-mono-num text-[10px] text-muted">{p.k}</div>
                    <div
                      className="font-mono-num text-xs font-semibold mt-0.5"
                      style={{ color: p.highlight ? 'var(--accent-ink)' : 'var(--ink-primary)' }}
                    >
                      {fmtDec(p.v)}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="surface-subtle rounded-[8px] p-4 text-xs text-muted">
              Distribuição individual indisponível nos microdados para esta edição (curso com
              restrição de sigilo LGPD ou sem concluintes válidos).
            </div>
          )}
        </div>

        {/* Grandes Áreas Breakdown */}
        {microCohort && microCohort.areas.length > 0 && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono-num uppercase tracking-wider text-muted">
                Desempenho por Área Médica ({effectiveYear})
              </h3>
              <span className="font-mono-num text-[10px] text-muted">
                Curso vs. Brasil (traço)
              </span>
            </div>
            <div className="space-y-2.5">
              {microCohort.areas.map((pct, idx) => {
                const natVal = natAreas[idx]?.pctAcerto ?? 0;
                const diff = Math.round((pct - natVal) * 10) / 10;
                return (
                  <div key={areaLabels[idx]} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-primary font-medium truncate">{areaLabels[idx]}</span>
                      <span className="font-mono-num text-xs shrink-0">
                        <strong style={{ color: pct >= natVal ? 'var(--accent-ink)' : 'var(--ink-primary)' }}>
                          {fmtPct(pct)}
                        </strong>
                        <span
                          className="text-[10px] ml-1.5"
                          style={{
                            color: diff >= 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                          }}
                        >
                          ({diff >= 0 ? '+' : ''}
                          {fmtDec(diff)} pp)
                        </span>
                      </span>
                    </div>
                    <div className="relative bar-track h-1.5">
                      <div
                        className="h-full rounded-[3px]"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            pct >= natVal ? 'var(--accent-primary)' : 'var(--border-strong)',
                        }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-px"
                        style={{
                          left: `${natVal}%`,
                          backgroundColor: 'var(--ink-primary)',
                          opacity: 0.65,
                        }}
                        title={`Média Brasil: ${fmtPct(natVal)}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Internal Cohort Comparison: Concluintes vs Quartanistas 2026 */}
        {quartanistasCohort && (
          <div className="surface-subtle rounded-[8px] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-mono-num uppercase tracking-wider text-muted">
                  Quartanistas (4º ano) vs. Concluintes (6º ano) · 2026
                </h3>
                <p className="text-[11px] text-secondary mt-0.5">
                  Progresso interno da turma do 4º ano em relação aos formandos na mesma régua TRI
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="surface rounded-[6px] p-2.5">
                <div className="text-[10px] font-mono-num text-muted">Quartanistas (n)</div>
                <div className="font-mono-num text-sm font-semibold mt-0.5">
                  {fmtInt(quartanistasCohort.totalMicro)}
                </div>
              </div>
              <div className="surface rounded-[6px] p-2.5">
                <div className="text-[10px] font-mono-num text-muted">Nota Média 4º ano</div>
                <div className="font-mono-num text-sm font-semibold mt-0.5">
                  {fmtDec(quartanistasCohort.media)}
                </div>
              </div>
              <div className="surface rounded-[6px] p-2.5">
                <div className="text-[10px] font-mono-num text-muted">% ≥ 60 (4º ano)</div>
                <div className="font-mono-num text-sm font-semibold mt-0.5">
                  {fmtPct(quartanistasCohort.pct60)}
                </div>
              </div>
            </div>

            {quartanistasCohort.areas.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                {quartanistasCohort.areas.map((qp, idx) => (
                  <div key={AREAS_2026_LABELS[idx]} className="surface rounded-[5px] px-2 py-1.5">
                    <div className="text-[10px] text-muted truncate" title={AREAS_2026_LABELS[idx]}>
                      {AREAS_2026_LABELS[idx]}
                    </div>
                    <div className="font-mono-num text-xs font-semibold text-primary mt-0.5">
                      {fmtPct(qp)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
