import { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import type {
  AnalyticsSummary,
  CourseSummary,
  EditionMode,
  ThemeMode,
} from '../types/enamed';
import { activeYearForEdition, fmtDec, fmtInt, fmtPct } from '../utils/format';
import { ChartCanvas } from './ui/ChartCanvas';

interface AnalyticsViewProps {
  courses: CourseSummary[];
  analytics: AnalyticsSummary;
  edition: EditionMode;
  theme: ThemeMode;
  onOpenDrawer: (coCurso: string) => void;
}

const CHART_FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif';

export function AnalyticsView({
  courses,
  analytics,
  edition,
  theme,
  onOpenDrawer,
}: AnalyticsViewProps) {
  const [catMethod, setCatMethod] = useState<'weighted' | 'simple'>('weighted');
  const [scatterFilter, setScatterFilter] = useState<'all' | 'publica' | 'privada'>('all');

  const yr = activeYearForEdition(edition);
  const isCompare = edition === 'compare';
  const natYr = analytics.national[yr];
  const natAvg = catMethod === 'weighted' ? natYr.pctPonderada : natYr.pctSimples;

  const catList = analytics.categories[yr];

  // Scatter data for selected year
  const scatterByConcept = useMemo(() => {
    const groups: Record<number, { x: number; y: number; c: CourseSummary }[]> = {
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
    };
    for (const c of courses) {
      const ed = c.edicoes[yr];
      if (!ed || !ed.conceitoMec || ed.avaliados == null || ed.pctProficiencia == null) continue;
      if (scatterFilter === 'publica' && !c.categoria.startsWith('Pública')) continue;
      if (scatterFilter === 'privada' && c.categoria.startsWith('Pública')) continue;
      groups[ed.conceitoMec].push({
        x: ed.avaliados,
        y: ed.pctProficiencia,
        c,
      });
    }
    return groups;
  }, [courses, yr, scatterFilter]);

  const quar = analytics.quartanistas2026;

  return (
    <div className="space-y-8">
      <div className="max-w-3xl space-y-1.5">
        <p className="text-xs font-semibold" style={{ color: 'var(--accent-ink)' }}>
          Radiografia por Conceito, Natureza Jurídica, Área Médica e Coorte
        </p>
        <h1 className="heading-apple text-2xl sm:text-3xl text-primary">
          Análises Estruturais &amp; Grandes Áreas Médicas
        </h1>
        <p className="text-sm text-secondary leading-relaxed">
          Distribuição oficial dos conceitos MEC, desempenho por categoria administrativa com linha
          de referência nacional, acerto médio nas grandes áreas e o contraste entre concluintes
          (6º&nbsp;ano) e quartanistas (4º&nbsp;ano) em 2026.
        </p>
      </div>

      {/* Row 1: Concepts Distribution + Category Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Concept Distribution */}
        <div className="surface rounded-[20px] p-5 sm:p-6 space-y-4 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="heading-apple text-[15px] text-primary">
                Distribuição de Conceitos MEC
              </h2>
              <p className="text-xs text-muted mt-1">
                {isCompare
                  ? 'Comparativo 2025 (348 cursos) vs. 2026 (342 cursos)'
                  : `${fmtInt(natYr.cursosAvaliados)} cursos avaliados com conceito em ${yr}`}
              </p>
            </div>
            <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full surface-subtle text-secondary">
              Cursos
            </span>
          </div>

          <ChartCanvas
            theme={theme}
            deps={[edition, analytics]}
            heightClass="h-64"
            ariaLabel="Distribuição de cursos por Conceito MEC de 1 a 5"
            buildConfig={({ cssVar }) => {
              const d25 = analytics.national['2025'].conceitosDist;
              const d26 = analytics.national['2026'].conceitosDist;
              const labels = ['C1 (<45%)', 'C2 (45–59%)', 'C3 (60–74%)', 'C4 (75–89%)', 'C5 (≥90%)'];
              const datasets = isCompare
                ? [
                    {
                      label: '2025',
                      data: d25.map((x) => x.count),
                      backgroundColor: d25.map((x) => cssVar(`--c${x.conceito}-bar`) + '66'),
                      borderColor: d25.map((x) => cssVar(`--c${x.conceito}-bar`)),
                      borderWidth: 1.2,
                      borderRadius: 6,
                      barPercentage: 0.78,
                    },
                    {
                      label: '2026',
                      data: d26.map((x) => x.count),
                      backgroundColor: d26.map((x) => cssVar(`--c${x.conceito}-bar`)),
                      borderRadius: 6,
                      barPercentage: 0.78,
                    },
                  ]
                : [
                    {
                      label: `Cursos (${yr})`,
                      data: natYr.conceitosDist.map((x) => x.count),
                      backgroundColor: natYr.conceitosDist.map((x) => cssVar(`--c${x.conceito}-bar`)),
                      borderRadius: 6,
                      barPercentage: 0.62,
                    },
                  ];

              return {
                type: 'bar',
                data: { labels, datasets },
                options: {
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      display: isCompare,
                      position: 'top',
                      align: 'end',
                      labels: {
                        color: cssVar('--ink-secondary'),
                        boxWidth: 10,
                        font: { family: CHART_FONT, size: 11, weight: 500 },
                      },
                    },
                    tooltip: {
                      callbacks: {
                        label: (item) => {
                          const idx = item.dataIndex;
                          const src =
                            isCompare && item.datasetIndex === 0
                              ? d25[idx]
                              : isCompare
                                ? d26[idx]
                                : natYr.conceitosDist[idx];
                          return `${item.dataset.label}: ${src.count} cursos (${fmtPct(src.pct)})`;
                        },
                      },
                    },
                  },
                  scales: {
                    x: {
                      grid: { display: false },
                      ticks: {
                        color: cssVar('--ink-secondary'),
                        font: { family: CHART_FONT, size: 11, weight: 600 },
                      },
                    },
                    y: {
                      beginAtZero: true,
                      suggestedMax: 145,
                      grid: { color: cssVar('--border-hairline') },
                      ticks: {
                        color: cssVar('--ink-secondary'),
                        font: { family: CHART_FONT, size: 11 },
                      },
                    },
                  },
                },
              };
            }}
          />
        </div>

        {/* Administrative Category Horizontal Bars */}
        <div className="surface rounded-[20px] p-5 sm:p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="heading-apple text-[15px] text-primary">
                Proficiência por Categoria Administrativa ({yr})
              </h2>
              <p className="text-xs text-muted mt-1">
                Linha vertical indica média nacional ({fmtPct(natAvg)}) · destaque azul acima da
                média
              </p>
            </div>
            <div className="seg-group shrink-0">
              <button
                type="button"
                onClick={() => setCatMethod('weighted')}
                className={`seg-btn ${catMethod === 'weighted' ? 'active' : ''}`}
              >
                Ponderada
              </button>
              <button
                type="button"
                onClick={() => setCatMethod('simple')}
                className={`seg-btn ${catMethod === 'simple' ? 'active' : ''}`}
              >
                Simples
              </button>
            </div>
          </div>

          <div className="space-y-3.5 pt-1">
            {[...catList]
              .sort((a, b) =>
                catMethod === 'weighted'
                  ? b.pctPonderada - a.pctPonderada
                  : b.pctSimples - a.pctSimples,
              )
              .map((item) => {
                const val = catMethod === 'weighted' ? item.pctPonderada : item.pctSimples;
                const above = val >= natAvg;
                return (
                  <div key={item.categoria} className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between text-xs gap-2 min-w-0">
                      <span className="font-medium text-primary truncate min-w-0">
                        {item.categoria}{' '}
                        <span className="tabular-num text-[11px] text-muted font-normal">
                          ({item.cursosAvaliados}&nbsp;cursos · {fmtInt(item.avaliados)}&nbsp;al.)
                        </span>
                      </span>
                      <span
                        className="tabular-num font-semibold whitespace-nowrap shrink-0"
                        style={{ color: above ? 'var(--accent-ink)' : 'var(--ink-secondary)' }}
                      >
                        {fmtPct(val)}
                      </span>
                    </div>
                    <div className="relative bar-track h-2">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${val}%`,
                          backgroundColor: above ? 'var(--accent-primary)' : 'var(--border-strong)',
                        }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-px"
                        style={{
                          left: `${natAvg}%`,
                          backgroundColor: 'var(--ink-primary)',
                          opacity: 0.65,
                        }}
                        title={`Média nacional: ${fmtPct(natAvg)}`}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {/* Row 2: Grandes Áreas Médicas + Scatter (n vs %) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Grandes Áreas Médicas */}
        <div className="surface rounded-[20px] p-5 sm:p-6 space-y-4 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="heading-apple text-[15px] text-primary">
                Desempenho por Grandes Áreas Médicas (
                {yr === '2025' ? '5\u00A0Áreas · 2025' : '7\u00A0Áreas · 2026'})
              </h2>
              <p className="text-xs text-muted mt-1">
                {yr === '2025'
                  ? 'Percentual médio de acertos nos 90 itens válidos (aplicação 2025)'
                  : 'Percentual médio de acertos nos 94 itens válidos: Concluintes vs. Quartanistas'}
              </p>
            </div>
            <span className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full surface-subtle text-secondary">
              {yr === '2025' ? '5\u00A0Áreas' : '7\u00A0Áreas'}
            </span>
          </div>

          {yr === '2025' ? (
            <div className="space-y-3.5 pt-1">
              {analytics.areas.areas2025.map((a) => (
                <div key={a.label} className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between text-xs gap-2 min-w-0">
                    <span className="font-medium text-primary truncate min-w-0">
                      {a.label}{' '}
                      <span className="tabular-num text-[11px] text-muted font-normal">
                        ({a.items}&nbsp;itens)
                      </span>
                    </span>
                    <span
                      className="tabular-num font-semibold whitespace-nowrap shrink-0"
                      style={{ color: 'var(--accent-ink)' }}
                    >
                      {fmtPct(a.pctAcerto)}
                    </span>
                  </div>
                  <div className="bar-track h-2">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${a.pctAcerto}%`,
                        backgroundColor: 'var(--accent-primary)',
                      }}
                    />
                  </div>
                </div>
              ))}
              <div className="surface-subtle rounded-[12px] p-3 text-xs text-secondary flex items-start gap-2.5 leading-relaxed">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-muted" />
                <span className="min-w-0">
                  Em 2025 o INEP agrupou 5 áreas (90 itens válidos). A partir de 2026 passou a
                  divulgar 7 áreas separando Saúde Coletiva (10 itens) e Saúde Mental (10 itens).
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5 pt-1">
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-secondary">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  />
                  Concluintes (6º&nbsp;ano)
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--border-strong)' }}
                  />
                  Quartanistas (4º&nbsp;ano)
                </span>
              </div>
              {analytics.areas.areas2026Concluintes.map((a, i) => {
                const qArea = analytics.areas.areas2026Quartanistas[i];
                const gap = Math.round((a.pctAcerto - qArea.pctAcerto) * 10) / 10;
                return (
                  <div key={a.label} className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between text-xs gap-x-2 gap-y-0.5 min-w-0">
                      <span className="font-medium text-primary truncate min-w-0">
                        {a.label}{' '}
                        <span className="tabular-num text-[11px] text-muted font-normal">
                          ({a.items}q)
                        </span>
                      </span>
                      <span className="tabular-num text-xs whitespace-nowrap shrink-0">
                        <strong className="font-semibold" style={{ color: 'var(--accent-ink)' }}>
                          {fmtPct(a.pctAcerto)}
                        </strong>
                        <span className="text-muted mx-1">vs</span>
                        <span className="text-secondary">{fmtPct(qArea.pctAcerto)}</span>
                        <span className="text-[11px] text-muted ml-1">
                          (+{fmtDec(gap)}&nbsp;pp)
                        </span>
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="bar-track h-1.5">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${a.pctAcerto}%`,
                            backgroundColor: 'var(--accent-primary)',
                          }}
                        />
                      </div>
                      <div className="bar-track h-1.5">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${qArea.pctAcerto}%`,
                            backgroundColor: 'var(--border-strong)',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Scatter: n vs % */}
        <div className="surface rounded-[20px] p-5 sm:p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="heading-apple text-[15px] text-primary">
                Dispersão: Tamanho da Turma (n) × Proficiência ({yr})
              </h2>
              <p className="text-xs text-muted mt-1">
                Linha tracejada = média Brasil ({fmtPct(natYr.pctPonderada)}) · clique no ponto para
                abrir Raio-X
              </p>
            </div>
            <div className="seg-group shrink-0">
              <button
                type="button"
                onClick={() => setScatterFilter('all')}
                className={`seg-btn ${scatterFilter === 'all' ? 'active' : ''}`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setScatterFilter('publica')}
                className={`seg-btn ${scatterFilter === 'publica' ? 'active' : ''}`}
              >
                Públicas
              </button>
              <button
                type="button"
                onClick={() => setScatterFilter('privada')}
                className={`seg-btn ${scatterFilter === 'privada' ? 'active' : ''}`}
              >
                Privadas
              </button>
            </div>
          </div>

          <ChartCanvas
            theme={theme}
            deps={[scatterByConcept, natYr.pctPonderada]}
            heightClass="h-72"
            ariaLabel="Gráfico de dispersão entre número de concluintes avaliados e percentual de proficiência"
            referenceLines={[
              {
                axis: 'y',
                value: natYr.pctPonderada,
                label: `Brasil ${fmtPct(natYr.pctPonderada)}`,
              },
            ]}
            onPointClick={(dsIdx, ptIdx) => {
              const concept = dsIdx + 1;
              const target = scatterByConcept[concept]?.[ptIdx];
              if (target) onOpenDrawer(target.c.coCurso);
            }}
            buildConfig={({ cssVar }) => ({
              type: 'scatter',
              data: {
                datasets: [1, 2, 3, 4, 5].map((cNum) => ({
                  label: `Conceito ${cNum}`,
                  data: scatterByConcept[cNum].map((p) => ({ x: p.x, y: p.y })),
                  backgroundColor: cssVar(`--c${cNum}-bar`) + 'CC',
                  pointRadius: 3.8,
                  pointHoverRadius: 6,
                })),
              },
              options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    display: true,
                    position: 'bottom',
                    labels: {
                      color: cssVar('--ink-secondary'),
                      boxWidth: 9,
                      font: { family: CHART_FONT, size: 11 },
                    },
                  },
                  tooltip: {
                    callbacks: {
                      label: (ctx) => {
                        const item = scatterByConcept[ctx.datasetIndex + 1]?.[ctx.dataIndex];
                        if (!item) return '';
                        return `${item.c.sigla} · ${item.c.municipio} (${item.c.uf}): ${fmtPct(item.y)} | n=${item.x} (C${ctx.datasetIndex + 1})`;
                      },
                    },
                  },
                },
                scales: {
                  x: {
                    title: {
                      display: true,
                      text: 'Concluintes avaliados (n)',
                      color: cssVar('--ink-secondary'),
                      font: { family: CHART_FONT, size: 11, weight: 500 },
                    },
                    grid: { color: cssVar('--border-hairline') },
                    ticks: {
                      color: cssVar('--ink-secondary'),
                      font: { family: CHART_FONT, size: 11 },
                    },
                  },
                  y: {
                    min: 0,
                    max: 105,
                    title: {
                      display: true,
                      text: '% Proficiência',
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
                },
              },
            })}
          />
        </div>
      </div>

      {/* Row 3: Full-width Quartanistas vs Concluintes 2026 Panorama */}
      <div className="surface rounded-[20px] p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 hairline-b pb-5">
          <div className="max-w-2xl space-y-1.5 min-w-0">
            <p className="text-xs font-semibold" style={{ color: 'var(--accent-ink)' }}>
              Novidade dos Microdados 2026 · Separados do Conceito MEC
            </p>
            <h2 className="heading-apple text-xl sm:text-2xl text-primary">
              Concluintes (6º&nbsp;ano) vs. Quartanistas (4º&nbsp;ano) em 2026
            </h2>
            <p className="text-xs text-secondary leading-relaxed">
              Em 2026, o ENAMED passou a avaliar também estudantes do 4º&nbsp;ano como diagnóstico
              formativo. As notas estão equalizadas na mesma régua TRI de 0 a 100 (ponto de corte de
              proficiência&nbsp;=&nbsp;60,0).
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full sm:w-auto shrink-0">
            <div className="surface-subtle rounded-[12px] px-4 py-3 min-w-0">
              <div className="text-[11px] font-medium text-muted">Concluintes 2026</div>
              <div
                className="kpi-num text-lg mt-1 whitespace-nowrap"
                style={{ color: 'var(--accent-ink)' }}
              >
                {fmtPct(analytics.national['2026'].pctPonderada)}&nbsp;≥&nbsp;60
              </div>
              <div className="tabular-num text-[11px] text-muted mt-0.5 whitespace-nowrap">
                Mediana {fmtDec(analytics.national['2026'].notaMediana)} · n=
                {fmtInt(analytics.national['2026'].avaliados)}
              </div>
            </div>
            <div className="surface-subtle rounded-[12px] px-4 py-3 min-w-0">
              <div className="text-[11px] font-medium text-muted">Quartanistas 2026</div>
              <div className="kpi-num text-lg text-primary mt-1 whitespace-nowrap">
                {fmtPct(quar.pct60)}&nbsp;≥&nbsp;60
              </div>
              <div className="tabular-num text-[11px] text-muted mt-0.5 whitespace-nowrap">
                Mediana {fmtDec(quar.notaMediana)} · n={fmtInt(quar.totalValid)}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Distribution Overlay */}
          <div className="lg:col-span-7 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-primary">
                Distribuição de Notas Gerais (<span className="font-mono-code">NT_GER</span> · 0 a
                100)
              </span>
              <span className="tabular-num text-[11px] text-muted whitespace-nowrap">
                Corte de proficiência:&nbsp;60,0
              </span>
            </div>
            <ChartCanvas
              theme={theme}
              deps={[quar]}
              heightClass="h-64"
              ariaLabel="Curva comparativa da distribuição de notas entre concluintes e quartanistas em 2026"
              referenceLines={[{ axis: 'x', value: 12, label: 'Corte 60,0', dashed: true }]}
              buildConfig={({ cssVar }) => {
                const labels = Array.from({ length: 20 }, (_, i) => `${i * 5}–${i * 5 + 5}`);
                return {
                  type: 'line',
                  data: {
                    labels,
                    datasets: [
                      {
                        label: 'Concluintes (6º ano)',
                        data: quar.concluintesHist20Pct,
                        borderColor: cssVar('--accent-primary'),
                        backgroundColor: cssVar('--accent-primary') + '24',
                        fill: true,
                        tension: 0.25,
                        pointRadius: 2,
                      },
                      {
                        label: 'Quartanistas (4º ano)',
                        data: quar.hist20Pct,
                        borderColor: cssVar('--ink-secondary'),
                        backgroundColor: cssVar('--ink-muted') + '1F',
                        fill: true,
                        tension: 0.25,
                        pointRadius: 2,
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
                          label: (item) =>
                            `${item.dataset.label}: ${fmtPct(Number(item.raw))} dos alunos`,
                        },
                      },
                    },
                    scales: {
                      x: {
                        grid: { display: false },
                        ticks: {
                          color: cssVar('--ink-secondary'),
                          maxRotation: 45,
                          font: { family: CHART_FONT, size: 10 },
                        },
                      },
                      y: {
                        beginAtZero: true,
                        grid: { color: cssVar('--border-hairline') },
                        ticks: {
                          color: cssVar('--ink-secondary'),
                          font: { family: CHART_FONT, size: 11 },
                          callback: (v) => `${v}%`,
                        },
                      },
                    },
                  },
                };
              }}
            />
          </div>

          {/* Breakdown by category */}
          <div className="lg:col-span-5 space-y-3 min-w-0">
            <div className="text-xs font-semibold text-primary">
              Nota Média e %&nbsp;≥&nbsp;60 por Categoria (2026)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="hairline-b text-[11px] font-semibold text-muted">
                    <th className="py-2.5 pr-2">Categoria</th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">Concl.</th>
                    <th className="py-2.5 pl-2 text-right whitespace-nowrap">Quart.</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                  {quar.byCategoria.map((row) => (
                    <tr key={row.categoria}>
                      <td className="py-2.5 pr-2 text-primary font-medium">{row.categoria}</td>
                      <td className="py-2.5 px-2 text-right tabular-num whitespace-nowrap">
                        <span style={{ color: 'var(--accent-ink)' }} className="font-semibold">
                          {fmtDec(row.concluintesMedia)}
                        </span>
                        <span className="text-[11px] text-muted block">
                          {fmtPct(row.concluintesPct60)}&nbsp;≥&nbsp;60
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-num whitespace-nowrap">
                        <span className="text-primary font-medium">
                          {fmtDec(row.quartanistasMedia)}
                        </span>
                        <span className="text-[11px] text-muted block">
                          {fmtPct(row.quartanistasPct60)}&nbsp;≥&nbsp;60
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
