import { useEffect, useState } from 'react';
import { AlertTriangle, Check, ImageDown, Plus, Star, X } from 'lucide-react';
import type {
  AnalyticsSummary,
  CourseDetail,
  CourseSummary,
  EditionMode,
  EditionYear,
  ThemeMode,
} from '../types/enamed';
import { exportCourseCardPng } from '../utils/exportCard';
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
import { classifyHomogeneity } from '../utils/stats';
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
  onShowToast: (msg: string) => void;
  onClose: () => void;
}

const CHART_FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif';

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
  onShowToast,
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
  const homogeneity = classifyHomogeneity(ed.iqr);
  const internatoGainPp =
    quartanistasCohort && course.edicoes['2026']?.pctProficiencia != null
      ? Math.round((course.edicoes['2026'].pctProficiencia - quartanistasCohort.pct60) * 10) / 10
      : null;

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={`Raio-X ${course.sigla}`}
    >
      <div className="drawer-backdrop absolute inset-0" onClick={onClose} />
      <aside className="absolute right-0 top-0 bottom-0 w-full max-w-xl surface-glass sm:rounded-l-[24px] overflow-y-auto p-5 sm:p-7 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 hairline-b pb-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="heading-apple text-xl sm:text-2xl text-primary">
                {course.sigla} · {course.municipio} ({course.uf})
              </h2>
              <ConceptBadge
                conceito={ed.conceitoMec}
                status={ed.statusConceito}
                prefix="Conceito"
              />
              {course.cebas && (
                <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[11px] font-medium px-2.5 py-0.5 rounded-full surface-subtle text-secondary">
                  CEBAS
                </span>
              )}
            </div>
            <p className="text-xs text-secondary leading-snug">{course.nomeIes}</p>
            <p className="text-[11px] text-muted leading-relaxed">
              <span className="font-mono-code">CO_CURSO:&nbsp;{course.coCurso}</span> ·{' '}
              <span className="font-mono-code">CO_IES:&nbsp;{course.coIes}</span> ·{' '}
              {course.categoria} · {course.orgAcademica}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tactile p-2 rounded-full surface-subtle text-secondary hover:text-primary cursor-pointer shrink-0 inline-flex items-center justify-center"
            aria-label="Fechar Raio-X"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action & Year Toggle Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="seg-group">
            <button
              type="button"
              disabled={!has2025}
              onClick={() => setDrawerYear('2025')}
              className={`seg-btn tabular-num ${effectiveYear === '2025' ? 'active' : ''} ${
                !has2025 ? 'opacity-40 cursor-not-allowed' : ''
              }`}
            >
              2025
              {course.edicoes['2025']?.conceitoMec ? `\u00A0(C${course.edicoes['2025'].conceitoMec})` : ''}
            </button>
            <button
              type="button"
              disabled={!has2026}
              onClick={() => setDrawerYear('2026')}
              className={`seg-btn tabular-num ${effectiveYear === '2026' ? 'active' : ''} ${
                !has2026 ? 'opacity-40 cursor-not-allowed' : ''
              }`}
            >
              2026
              {course.edicoes['2026']?.conceitoMec ? `\u00A0(C${course.edicoes['2026'].conceitoMec})` : ''}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(course.coCurso)}
              className="btn-apple-secondary px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Star
                className="w-3.5 h-3.5 shrink-0"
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
              className="tactile px-3 py-1.5 rounded-[12px] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border"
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
              {isCompared ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Plus className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isCompared ? 'Na comparação' : 'Comparar'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                exportCourseCardPng(course, detail, analytics, effectiveYear, theme);
                onShowToast(`Cartão PNG de ${course.sigla} salvo`);
              }}
              className="btn-apple-secondary px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Baixar cartão visual em PNG pronto para compartilhar"
            >
              <ImageDown className="w-3.5 h-3.5 text-secondary shrink-0" />
              <span>Salvar PNG</span>
            </button>
          </div>
        </div>

        {/* Core Metrics Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="surface-subtle rounded-[12px] p-3.5 min-w-0">
            <div className="text-[11px] font-medium text-muted">Proficiência</div>
            <div
              className="kpi-num text-xl mt-1"
              style={{ color: 'var(--accent-ink)' }}
            >
              {fmtPct(ed.pctProficiencia)}
            </div>
            <div className="tabular-num text-[11px] text-muted mt-1">
              {delta.pp !== null ? `25→26:\u00A0${fmtDeltaPp(delta.pp)}` : `Ano\u00A0${effectiveYear}`}
            </div>
          </div>

          <div className="surface-subtle rounded-[12px] p-3.5 min-w-0">
            <div className="text-[11px] font-medium text-muted">Avaliados (n)</div>
            <div className="kpi-num text-xl text-primary mt-1">{fmtInt(ed.avaliados)}</div>
            <div className="tabular-num text-[11px] text-muted mt-1">
              {ed.proficientes !== null ? `${fmtInt(ed.proficientes)}\u00A0prof.` : '—'} ·{' '}
              {fmtPct(ed.taxaParticipacao, 0)}
            </div>
          </div>

          <div className="surface-subtle rounded-[12px] p-3.5 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-muted">Nota Mediana</span>
              {homogeneity && (
                <span className="text-[10px] font-medium text-secondary truncate">
                  {homogeneity.label}
                </span>
              )}
            </div>
            <div className="kpi-num text-xl text-primary mt-1">{fmtDec(ed.notaMediana)}</div>
            <div className="tabular-num text-[11px] text-muted mt-1">
              Média {fmtDec(ed.notaMedia)} · IQR {fmtDec(ed.iqr)}
            </div>
          </div>

          <div className="surface-subtle rounded-[12px] p-3.5 min-w-0">
            <div className="text-[11px] font-medium text-muted">Posição &amp; IC95</div>
            <div className="kpi-num text-xl text-primary mt-1">
              {ed.rankNacional ? `#${ed.rankNacional}` : '—'}
            </div>
            <div className="tabular-num text-[11px] text-muted mt-1">
              {ed.rankUf ? `#${ed.rankUf}\u00A0${course.uf}` : 'Sem rank'} · IC95&nbsp;≥&nbsp;
              {fmtPct(ed.wilsonLower95)}
            </div>
          </div>
        </div>

        {/* Transparent Statistical & Cohort Warnings */}
        {ed.statusConceito === 'sub_judice' && (
          <div
            className="rounded-[14px] px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--warn-bg)',
              color: 'var(--warn-fg)',
              border: '1px solid var(--warn-border)',
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0">
              <strong>Sub judice (2025):</strong> o Conceito Enade de 2025 deste curso foi suspenso
              por decisão judicial na planilha oficial do INEP. Os gráficos abaixo refletem apenas os
              microdados brutos de participantes presentes.
            </span>
          </div>
        )}

        {ed.avaliados !== null && ed.avaliados < 30 && (
          <div
            className="rounded-[14px] px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--warn-bg)',
              color: 'var(--warn-fg)',
              border: '1px solid var(--warn-border)',
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0">
              <strong>Amostra pequena (n&nbsp;=&nbsp;{ed.avaliados}):</strong> turmas com menos de
              30 concluintes avaliados apresentam maior variabilidade estatística (limite inferior
              do IC Wilson 95%:{' '}
              <span className="tabular-num font-semibold">{fmtPct(ed.wilsonLower95)}</span>).
            </span>
          </div>
        )}

        {delta.alertaEncolhimento && (
          <div
            className="rounded-[14px] px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--warn-bg)',
              color: 'var(--warn-fg)',
              border: '1px solid var(--warn-border)',
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0">
              <strong>Redução acentuada de turma:</strong> os concluintes avaliados passaram de{' '}
              <span className="tabular-num font-semibold">
                {course.edicoes['2025']?.avaliados}
              </span>{' '}
              (2025) para{' '}
              <span className="tabular-num font-semibold">
                {course.edicoes['2026']?.avaliados}
              </span>{' '}
              (2026), variação de{' '}
              <span className="tabular-num font-semibold">{fmtDeltaPct(delta.nDiffPct)}</span>.
            </span>
          </div>
        )}

        {effectiveYear === '2026' && course.coorteEstimadaRuido && (
          <div className="surface-subtle rounded-[14px] px-4 py-3 text-xs text-secondary leading-relaxed">
            <strong>Transparência de coorte (microdados 2026):</strong> nos registros brutos do
            arquivo de provas deste curso, o campo{' '}
            <code className="font-mono-code">NU_ANO_CURSO</code> diverge em mais de 3 registros do
            total oficial de concluintes da planilha MEC. Os indicadores principais seguem a
            planilha oficial do INEP.
          </div>
        )}

        {/* Histogram + Percentiles */}
        <div className="space-y-3.5 pt-1">
          <div>
            <h3 className="heading-apple text-sm text-primary">
              Histograma de Notas ({effectiveYear}) vs. Brasil
            </h3>
            <p className="text-xs text-secondary mt-0.5">
              Barras = turma de concluintes · linha = curva nacional ({effectiveYear}) · corte 60,0
            </p>
          </div>

          {detailsLoading && !microCohort ? (
            <div className="surface-subtle rounded-[14px] h-52 flex items-center justify-center text-xs text-muted">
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
                        borderRadius: 5,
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
                          font: { family: CHART_FONT, size: 11 },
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
                          font: { family: CHART_FONT, size: 10 },
                        },
                      },
                      y: {
                        beginAtZero: true,
                        grid: { color: cssVar('--border-hairline') },
                        ticks: {
                          color: cssVar('--ink-muted'),
                          font: { family: CHART_FONT, size: 10 },
                          callback: (v) => `${v}%`,
                        },
                      },
                    },
                  },
                })}
              />

              {/* Percentiles Strip */}
              <div className="grid grid-cols-5 gap-2 text-center">
                {[
                  { k: 'P10', v: microCohort.p10 },
                  { k: 'P25', v: microCohort.p25 },
                  { k: 'Mediana', v: microCohort.p50, highlight: true },
                  { k: 'P75', v: microCohort.p75 },
                  { k: 'P90', v: microCohort.p90 },
                ].map((p) => (
                  <div key={p.k} className="surface-subtle rounded-[12px] py-2.5 px-1 min-w-0">
                    <div className="text-[10px] font-medium text-muted truncate">{p.k}</div>
                    <div
                      className="tabular-num text-xs font-semibold mt-0.5"
                      style={{ color: p.highlight ? 'var(--accent-ink)' : 'var(--ink-primary)' }}
                    >
                      {fmtDec(p.v)}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="surface-subtle rounded-[14px] p-4 text-xs text-muted leading-relaxed">
              Distribuição individual indisponível nos microdados para esta edição (curso com
              restrição de sigilo LGPD ou sem concluintes válidos).
            </div>
          )}
        </div>

        {/* Grandes Áreas Breakdown */}
        {microCohort && microCohort.areas.length > 0 && (
          <div className="space-y-3.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="heading-apple text-sm text-primary">
                Desempenho por Área Médica ({effectiveYear})
              </h3>
              <span className="text-[11px] text-muted whitespace-nowrap">
                Curso vs. Brasil (traço)
              </span>
            </div>
            <div className="space-y-3">
              {microCohort.areas.map((pct, idx) => {
                const natVal = natAreas[idx]?.pctAcerto ?? 0;
                const diff = Math.round((pct - natVal) * 10) / 10;
                return (
                  <div key={areaLabels[idx]} className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between text-xs gap-2 min-w-0">
                      <span className="text-primary font-medium truncate min-w-0">
                        {areaLabels[idx]}
                      </span>
                      <span className="tabular-num text-xs whitespace-nowrap shrink-0">
                        <strong
                          className="font-semibold"
                          style={{
                            color: pct >= natVal ? 'var(--accent-ink)' : 'var(--ink-primary)',
                          }}
                        >
                          {fmtPct(pct)}
                        </strong>
                        <span
                          className="text-[11px] ml-1.5 font-medium"
                          style={{
                            color: diff >= 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                          }}
                        >
                          ({diff >= 0 ? '+' : ''}
                          {fmtDec(diff)}&nbsp;pp)
                        </span>
                      </span>
                    </div>
                    <div className="relative bar-track h-1.5">
                      <div
                        className="bar-fill"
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
          <div className="surface-subtle rounded-[16px] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="heading-apple text-sm text-primary">
                  Quartanistas (4º&nbsp;ano) vs. Concluintes (6º&nbsp;ano) · 2026
                </h3>
                <p className="text-xs text-secondary mt-0.5">
                  Progresso interno da turma do 4º&nbsp;ano em relação aos formandos na mesma régua
                  TRI
                </p>
              </div>
              {internatoGainPp !== null && (
                <span
                  className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor:
                      internatoGainPp >= 0 ? 'var(--delta-up-bg)' : 'var(--delta-down-bg)',
                    color: internatoGainPp >= 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                  }}
                  title="Diferença de proficiência entre Concluintes (6º ano) e Quartanistas (4º ano) em 2026"
                >
                  Internato:&nbsp;{fmtDeltaPp(internatoGainPp)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="surface-solid rounded-[12px] p-3 min-w-0">
                <div className="text-[10px] font-medium text-muted">Quartanistas</div>
                <div className="tabular-num text-sm font-semibold text-primary mt-1">
                  {fmtInt(quartanistasCohort.totalMicro)}
                </div>
              </div>
              <div className="surface-solid rounded-[12px] p-3 min-w-0">
                <div className="text-[10px] font-medium text-muted">Média 4º&nbsp;ano</div>
                <div className="tabular-num text-sm font-semibold text-primary mt-1">
                  {fmtDec(quartanistasCohort.media)}
                </div>
              </div>
              <div className="surface-solid rounded-[12px] p-3 min-w-0">
                <div className="text-[10px] font-medium text-muted">%&nbsp;≥&nbsp;60</div>
                <div className="tabular-num text-sm font-semibold text-primary mt-1">
                  {fmtPct(quartanistasCohort.pct60)}
                </div>
              </div>
            </div>

            {quartanistasCohort.areas.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {quartanistasCohort.areas.map((qp, idx) => (
                  <div
                    key={AREAS_2026_LABELS[idx]}
                    className="surface-solid rounded-[10px] px-2.5 py-2 min-w-0"
                  >
                    <div
                      className="text-[10px] text-muted truncate"
                      title={AREAS_2026_LABELS[idx]}
                    >
                      {AREAS_2026_LABELS[idx]}
                    </div>
                    <div className="tabular-num text-xs font-semibold text-primary mt-0.5">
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
