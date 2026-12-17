import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Download,
  Info,
  Plus,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type {
  AnalyticsSummary,
  CourseSummary,
  FilterState,
  SortKey,
  StateSummary,
} from '../types/enamed';
import {
  activeYearForEdition,
  exportCoursesCsv,
  fmtDec,
  fmtDeltaPct,
  fmtDeltaPp,
  fmtInt,
  fmtPct,
  REGION_LABELS,
} from '../utils/format';
import { ConceptBadge } from './ui/ConceptBadge';
import { CustomSelect, type SelectOption } from './ui/CustomSelect';

interface RankingViewProps {
  courses: CourseSummary[];
  states: StateSummary[];
  analytics: AnalyticsSummary;
  filters: FilterState;
  onUpdateFilter: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void;
  onApplyFilterPatch: (patch: Partial<FilterState>, resetBase?: boolean) => void;
  onResetFilters: () => void;
  favorites: Set<string>;
  onToggleFavorite: (coCurso: string) => void;
  compareIds: string[];
  onToggleCompare: (coCurso: string) => void;
  onOpenDrawer: (coCurso: string) => void;
  onShowToast: (msg: string) => void;
}

const SORT_OPTIONS: SelectOption[] = [
  { value: 'pct', label: 'Ordenar: % MEC' },
  { value: 'wilson', label: 'IC Wilson 95%' },
  { value: 'nota', label: 'Nota Média TRI' },
  { value: 'mec', label: 'Conceito MEC' },
  { value: 'deltaUp', label: 'Maior Alta 25→26' },
  { value: 'deltaDown', label: 'Maior Queda 25→26' },
  { value: 'avaliados', label: 'Nº de Avaliados' },
  { value: 'participacao', label: 'Taxa de Adesão' },
];

const CONCEPT_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Conceito: Todos' },
  { value: '5', label: 'Conceito 5 (≥\u00A090%)' },
  { value: '4', label: 'Conceito 4 (75–89%)' },
  { value: '3', label: 'Conceito 3 (60–74%)' },
  { value: '2', label: 'Conceito 2 (45–59%)' },
  { value: '1', label: 'Conceito 1 (<\u00A045%)' },
  { value: '4-5', label: 'Conceitos 4 ou 5 (Alto)', group: 'Agrupamentos' },
  { value: '1-2', label: 'Conceitos 1 ou 2 (Insatisfatório)', group: 'Agrupamentos' },
];

const CATEGORY_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Categoria: Todas' },
  { value: 'all_public', label: 'Todas as Públicas', group: 'Agrupamentos' },
  { value: 'all_private', label: 'Todas as Privadas / Comunitárias', group: 'Agrupamentos' },
  { value: 'Pública Federal', label: 'Pública Federal', group: 'Detalhado' },
  { value: 'Pública Estadual', label: 'Pública Estadual', group: 'Detalhado' },
  { value: 'Pública Municipal', label: 'Pública Municipal', group: 'Detalhado' },
  { value: 'Especial', label: 'Especial', group: 'Detalhado' },
  { value: 'Comunitária/Confessional', label: 'Comunitária / Confessional', group: 'Detalhado' },
  { value: 'Privada sem fins lucrativos', label: 'Privada sem fins lucrativos', group: 'Detalhado' },
  { value: 'Privada com fins lucrativos', label: 'Privada com fins lucrativos', group: 'Detalhado' },
];

export function RankingView({
  courses,
  states,
  analytics,
  filters,
  onUpdateFilter,
  onApplyFilterPatch,
  onResetFilters,
  favorites,
  onToggleFavorite,
  compareIds,
  onToggleCompare,
  onOpenDrawer,
  onShowToast,
}: RankingViewProps) {
  const [contextDismissed, setContextDismissed] = useState(false);
  const [pageSize, setPageSize] = useState(60);

  const yr = activeYearForEdition(filters.edition);
  const isCompare = filters.edition === 'compare';

  const locationValue =
    filters.uf !== 'all'
      ? `uf:${filters.uf}`
      : filters.regiao !== 'all'
        ? `reg:${filters.regiao}`
        : 'all';

  const locationOptions: SelectOption[] = useMemo(() => {
    const opts: SelectOption[] = [{ value: 'all', label: 'Brasil (27 UFs)' }];
    (['N', 'NE', 'CO', 'SE', 'S'] as const).forEach((reg) => {
      opts.push({
        value: `reg:${reg}`,
        label: `Região ${REGION_LABELS[reg]}`,
        group: 'Macrorregiões',
      });
    });
    const sortedStates = [...states].sort((a, b) => a.uf.localeCompare(b.uf));
    for (const s of sortedStates) {
      opts.push({
        value: `uf:${s.uf}`,
        label: `${s.uf} — ${s.ufNome}`,
        hint: String(s[yr].cursosAvaliados),
        group: 'Estados (UF)',
      });
    }
    return opts;
  }, [states, yr]);

  const handleLocationChange = (val: string) => {
    if (val === 'all') {
      onUpdateFilter('uf', 'all');
      onUpdateFilter('regiao', 'all');
    } else if (val.startsWith('uf:')) {
      onUpdateFilter('uf', val.slice(3));
      onUpdateFilter('regiao', 'all');
    } else if (val.startsWith('reg:')) {
      onUpdateFilter('regiao', val.slice(4));
      onUpdateFilter('uf', 'all');
    }
  };

  const filtered = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const list = courses.filter((c) => {
      const ed = c.edicoes[yr];
      if (!ed) return false;
      if (!filters.includeSc && ed.conceitoMec === null) return false;

      if (q) {
        const hay = `${c.sigla} ${c.siglaOficial || ''} ${c.nomeIes} ${c.municipio} ${c.uf} ${c.coCurso}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.uf !== 'all' && c.uf !== filters.uf) return false;
      if (filters.regiao !== 'all' && c.regiao !== filters.regiao) return false;
      if (filters.cat !== 'all') {
        if (filters.cat === 'all_public') {
          if (!c.categoria.startsWith('Pública')) return false;
        } else if (filters.cat === 'all_private') {
          if (c.categoria.startsWith('Pública')) return false;
        } else if (c.categoria !== filters.cat) {
          return false;
        }
      }

      if (filters.conceito !== 'all') {
        const cm = ed.conceitoMec;
        if (filters.conceito === '4-5') {
          if (cm !== 4 && cm !== 5) return false;
        } else if (filters.conceito === '1-2') {
          if (cm !== 1 && cm !== 2) return false;
        } else if (String(cm) !== filters.conceito) {
          return false;
        }
      }

      if (filters.cebasOnly && !c.cebas) return false;
      if (filters.favOnly && !favorites.has(c.coCurso)) return false;
      if (filters.shrinkOnly && !c.delta25to26.alertaEncolhimento) return false;
      if (filters.minN > 0 && (ed.avaliados ?? 0) < filters.minN) return false;
      if (
        filters.minParticipacao > 0 &&
        (ed.taxaParticipacao ?? -1) < filters.minParticipacao
      ) {
        return false;
      }
      return true;
    });

    const sortKey: SortKey = filters.sort;
    const dirMul = filters.sortDir === 'asc' ? -1 : 1;

    list.sort((a, b) => {
      const ea = a.edicoes[yr];
      const eb = b.edicoes[yr];
      const aEval = ea?.conceitoMec != null ? 1 : 0;
      const bEval = eb?.conceitoMec != null ? 1 : 0;
      if (aEval !== bEval) return bEval - aEval;

      if (sortKey === 'pct') {
        const pa = ea?.pctProficiencia ?? -1;
        const pb = eb?.pctProficiencia ?? -1;
        if (pb !== pa) return (pb - pa) * dirMul;
      } else if (sortKey === 'mec') {
        const ma = ea?.conceitoMec ?? -1;
        const mb = eb?.conceitoMec ?? -1;
        if (mb !== ma) return (mb - ma) * dirMul;
        const pa = ea?.pctProficiencia ?? -1;
        const pb = eb?.pctProficiencia ?? -1;
        if (pb !== pa) return (pb - pa) * dirMul;
      } else if (sortKey === 'wilson') {
        const wa = ea?.wilsonLower95 ?? -1;
        const wb = eb?.wilsonLower95 ?? -1;
        if (wb !== wa) return (wb - wa) * dirMul;
      } else if (sortKey === 'nota') {
        const na = ea?.notaMedia ?? -1;
        const nb = eb?.notaMedia ?? -1;
        if (nb !== na) return (nb - na) * dirMul;
      } else if (sortKey === 'avaliados') {
        const na = ea?.avaliados ?? -1;
        const nb = eb?.avaliados ?? -1;
        if (nb !== na) return (nb - na) * dirMul;
      } else if (sortKey === 'participacao') {
        const ta = ea?.taxaParticipacao ?? -1;
        const tb = eb?.taxaParticipacao ?? -1;
        if (tb !== ta) return (tb - ta) * dirMul;
      } else if (sortKey === 'deltaUp') {
        const da = a.delta25to26.pp ?? -999;
        const db = b.delta25to26.pp ?? -999;
        if (db !== da) return (db - da) * dirMul;
      } else if (sortKey === 'deltaDown') {
        const da = a.delta25to26.pp ?? 999;
        const db = b.delta25to26.pp ?? 999;
        if (da !== db) return (da - db) * dirMul;
      }

      const ra = ea?.rankNacional ?? 9999;
      const rb = eb?.rankNacional ?? 9999;
      if (ra !== rb) return (ra - rb) * dirMul;
      return (eb?.avaliados ?? 0) - (ea?.avaliados ?? 0);
    });

    return list;
  }, [courses, filters, yr, favorites]);

  const handleColumnSort = (col: SortKey) => {
    if (filters.sort === col) {
      onUpdateFilter('sortDir', filters.sortDir === 'desc' ? 'asc' : 'desc');
    } else {
      onApplyFilterPatch({ sort: col, sortDir: 'desc' });
    }
  };

  const PRESETS: {
    id: string;
    label: string;
    isActive: boolean;
    patch: Partial<FilterState>;
  }[] = [
    {
      id: 'pub-c5',
      label: 'Públicas C5',
      isActive: filters.cat === 'all_public' && filters.conceito === '5',
      patch: { cat: 'all_public', conceito: '5', sort: 'pct', sortDir: 'desc' },
    },
    {
      id: 'top-jumps',
      label: 'Maiores saltos 25→26',
      isActive: filters.sort === 'deltaUp' && filters.minN === 30,
      patch: { edition: 'compare', sort: 'deltaUp', sortDir: 'desc', minN: 30 },
    },
    {
      id: 'shrink-35',
      label: 'Redução severa (Δn ≤ −35%)',
      isActive: filters.shrinkOnly,
      patch: { edition: 'compare', shrinkOnly: true, sort: 'deltaUp', sortDir: 'desc' },
    },
    {
      id: 'large-n',
      label: 'Turmas grandes (n ≥ 80)',
      isActive: filters.minN === 80 && !filters.shrinkOnly && filters.cat === 'all',
      patch: { minN: 80, sort: 'pct', sortDir: 'desc' },
    },
    {
      id: 'high-part',
      label: 'Alta adesão (≥ 80%)',
      isActive: filters.minParticipacao === 80,
      patch: { minParticipacao: 80, sort: 'pct', sortDir: 'desc' },
    },
  ];

  const hasActiveFilters =
    filters.q.trim() !== '' ||
    filters.uf !== 'all' ||
    filters.regiao !== 'all' ||
    filters.cat !== 'all' ||
    filters.conceito !== 'all' ||
    filters.cebasOnly ||
    filters.favOnly ||
    filters.includeSc ||
    filters.shrinkOnly ||
    filters.minN > 0 ||
    filters.minParticipacao > 0;

  const visibleCourses = filtered.slice(0, pageSize);
  const natPct = analytics.national[yr].pctPonderada;

  return (
    <div className="space-y-5">
      {/* Methodological Context Strip in Compare Mode */}
      {isCompare && !contextDismissed && (
        <div
          className="rounded-[16px] px-4 sm:px-5 py-3.5 text-xs flex items-start justify-between gap-3"
          style={{
            backgroundColor: 'var(--warn-bg)',
            color: 'var(--warn-fg)',
            border: '1px solid var(--warn-border)',
          }}
        >
          <div className="flex items-start gap-2.5 leading-relaxed min-w-0">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0">
              <strong>Nota metodológica 2025&nbsp;→&nbsp;2026:</strong> o total de concluintes
              avaliados caiu <span className="tabular-num font-semibold">-31,3%</span> entre 2025 e
              2026 (de 39.005 para 26.796). Cursos com redução acentuada de turma (
              <span className="tabular-num whitespace-nowrap font-medium">Δn&nbsp;≤&nbsp;-35%</span>
              ) recebem sinalizador discreto ao lado do campus. Quartanistas (4º&nbsp;ano) não
              integram o Conceito MEC e aparecem no Raio-X e em Análises.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setContextDismissed(true)}
            className="tactile p-1 rounded-full hover:opacity-75 cursor-pointer shrink-0"
            aria-label="Dispensar nota metodológica"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="surface rounded-[20px] p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          {/* Search */}
          <div className="lg:col-span-4 relative min-w-0">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => {
                onUpdateFilter('q', e.target.value);
                setPageSize(60);
              }}
              placeholder="Buscar IES, sigla, cidade ou código e-MEC..."
              aria-label="Buscar instituição, cidade ou código"
              className="ds-input w-full pl-10 pr-8"
            />
            {filters.q && (
              <button
                type="button"
                onClick={() => onUpdateFilter('q', '')}
                className="tactile absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-muted hover:text-primary cursor-pointer"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-2 min-w-0">
            <CustomSelect
              value={locationValue}
              options={locationOptions}
              onChange={(v) => {
                handleLocationChange(v);
                setPageSize(60);
              }}
              ariaLabel="Filtrar por UF ou Região"
            />
          </div>

          <div className="lg:col-span-2 min-w-0">
            <CustomSelect
              value={filters.cat}
              options={CATEGORY_OPTIONS}
              onChange={(v) => {
                onUpdateFilter('cat', v);
                setPageSize(60);
              }}
              ariaLabel="Filtrar por categoria administrativa"
            />
          </div>

          <div className="lg:col-span-2 min-w-0">
            <CustomSelect
              value={filters.conceito}
              options={CONCEPT_OPTIONS}
              onChange={(v) => {
                onUpdateFilter('conceito', v);
                setPageSize(60);
              }}
              ariaLabel="Filtrar por Conceito MEC"
            />
          </div>

          <div className="lg:col-span-2 min-w-0">
            <CustomSelect
              value={filters.sort}
              options={SORT_OPTIONS}
              onChange={(v) => onApplyFilterPatch({ sort: v as SortKey, sortDir: 'desc' })}
              ariaLabel="Ordenar ranking"
            />
          </div>
        </div>

        {/* 1-Click Quick Filter Presets */}
        <div className="flex flex-wrap items-center gap-1.5 pt-3 hairline-t">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted mr-1 whitespace-nowrap">
            <Sparkles className="w-3 h-3 shrink-0" />
            Atalhos:
          </span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                if (p.isActive) {
                  onResetFilters();
                } else {
                  onApplyFilterPatch(p.patch, true);
                  setPageSize(60);
                }
              }}
              className="tactile inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer"
              style={
                p.isActive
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
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Secondary Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 hairline-t">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 surface-subtle rounded-[12px] px-3 py-1.5 max-w-full">
              <label
                htmlFor="minNFilter"
                className="text-xs font-medium text-secondary whitespace-nowrap shrink-0"
              >
                Mín. avaliados:
              </label>
              <input
                id="minNFilter"
                type="range"
                min={0}
                max={150}
                step={10}
                value={filters.minN}
                onChange={(e) => onUpdateFilter('minN', Number(e.target.value))}
                className="w-20 ds-range cursor-pointer"
              />
              <span className="tabular-num text-xs font-semibold min-w-[2.5ch] text-right text-primary">
                {filters.minN}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 surface-subtle rounded-[12px] px-3 py-1.5 max-w-full">
              <label
                htmlFor="minPartFilter"
                className="text-xs font-medium text-secondary whitespace-nowrap shrink-0"
                title="Taxa mínima de comparecimento (avaliados / inscritos)"
              >
                Mín. adesão:
              </label>
              <input
                id="minPartFilter"
                type="range"
                min={0}
                max={90}
                step={10}
                value={filters.minParticipacao}
                onChange={(e) => onUpdateFilter('minParticipacao', Number(e.target.value))}
                className="w-20 ds-range cursor-pointer"
              />
              <span className="tabular-num text-xs font-semibold min-w-[3.5ch] text-right text-primary">
                {filters.minParticipacao}%
              </span>
            </div>

            <button
              type="button"
              onClick={() => onUpdateFilter('cebasOnly', !filters.cebasOnly)}
              className={`tactile inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                filters.cebasOnly
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-secondary hover:text-primary'
              }`}
            >
              CEBAS
            </button>

            <button
              type="button"
              onClick={() => onUpdateFilter('favOnly', !filters.favOnly)}
              className={`tactile inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                filters.favOnly
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-secondary hover:text-primary'
              }`}
              title={
                favorites.size > 0
                  ? `${favorites.size} curso(s) salvos neste navegador`
                  : 'Favorite cursos para encontrá-los rapidamente'
              }
            >
              <Star
                className="w-3.5 h-3.5 shrink-0"
                style={
                  favorites.size > 0
                    ? { color: 'var(--accent-primary)', fill: 'var(--accent-primary)' }
                    : undefined
                }
              />
              <span className="tabular-num">Favoritos&nbsp;({favorites.size})</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateFilter('includeSc', !filters.includeSc)}
              className={`tactile inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                filters.includeSc
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-secondary hover:text-primary'
              }`}
            >
              Incluir SC / Susp.
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="tactile inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-medium text-muted hover:text-primary underline cursor-pointer px-1.5 py-1"
              >
                Limpar
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="tabular-num text-xs text-muted whitespace-nowrap">
              {fmtInt(filtered.length)}&nbsp;{filtered.length === 1 ? 'curso' : 'cursos'}
            </span>
            <button
              type="button"
              onClick={() => {
                exportCoursesCsv(
                  filtered,
                  filters.edition,
                  `enamed_${filters.edition}_recorte.csv`,
                );
                onShowToast(`Exportados ${filtered.length} cursos em CSV`);
              }}
              className="btn-apple-secondary px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-secondary shrink-0" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* Inline MEC Concept Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3.5 hairline-t text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted font-medium mr-1 whitespace-nowrap">Conceito MEC:</span>
            <span className="badge-c5 tabular-num inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full font-semibold">
              5&nbsp;·&nbsp;≥&nbsp;90%
            </span>
            <span className="badge-c4 tabular-num inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full font-semibold">
              4&nbsp;·&nbsp;75–89%
            </span>
            <span className="badge-c3 tabular-num inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full font-semibold">
              3&nbsp;·&nbsp;60–74%
            </span>
            <span className="badge-c2 tabular-num inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full font-semibold">
              2&nbsp;·&nbsp;45–59%
            </span>
            <span className="badge-c1 tabular-num inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full font-semibold">
              1&nbsp;·&nbsp;&lt;&nbsp;45%
            </span>
          </div>
          <span className="text-muted">
            Clique em qualquer curso para abrir o Raio-X (histograma, áreas e 4º&nbsp;ano)
          </span>
        </div>
      </div>

      {/* Main Ranking Surface */}
      <div className="surface rounded-[20px] overflow-hidden">
        {/* Desktop & Tablet Table (>= 640px) */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="hairline-b surface-subtle text-[11px] font-semibold text-muted">
                <th className="py-3 pl-5 pr-2 whitespace-nowrap" title="Comparar lado a lado">
                  Cmp
                </th>
                <th className="py-3 px-2 whitespace-nowrap" title="Salvar favorito">
                  Fav
                </th>
                <th className="py-3 px-2.5 whitespace-nowrap">#</th>
                <th className="py-3 px-3">Instituição &amp; Campus</th>
                <th className="py-3 px-3 hidden lg:table-cell whitespace-nowrap">Categoria</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleColumnSort('avaliados')}
                    className="inline-flex items-center justify-end gap-1 hover:text-primary cursor-pointer whitespace-nowrap"
                    style={
                      filters.sort === 'avaliados' ? { color: 'var(--accent-ink)' } : undefined
                    }
                    title="Ordenar por número de avaliados"
                  >
                    <span>Avaliados</span>
                    {filters.sort === 'avaliados' ? (
                      filters.sortDir === 'desc' ? (
                        <ArrowDown className="w-3 h-3 shrink-0" />
                      ) : (
                        <ArrowUp className="w-3 h-3 shrink-0" />
                      )
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-50 shrink-0" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap min-w-[175px]">
                  <button
                    type="button"
                    onClick={() => handleColumnSort('pct')}
                    className="inline-flex items-center justify-end gap-1 hover:text-primary cursor-pointer whitespace-nowrap"
                    style={filters.sort === 'pct' ? { color: 'var(--accent-ink)' } : undefined}
                    title="Ordenar por percentual de proficiência"
                  >
                    <span>
                      {filters.sort === 'wilson'
                        ? 'IC95 / Prof.'
                        : filters.sort === 'nota'
                          ? 'TRI / Prof.'
                          : filters.sort === 'participacao'
                            ? 'Adesão / Prof.'
                            : 'Proficiência'}
                    </span>
                    {filters.sort === 'pct' ? (
                      filters.sortDir === 'desc' ? (
                        <ArrowDown className="w-3 h-3 shrink-0" />
                      ) : (
                        <ArrowUp className="w-3 h-3 shrink-0" />
                      )
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-50 shrink-0" />
                    )}
                  </button>
                </th>
                <th className="py-3 pl-2 pr-5 text-center whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleColumnSort('mec')}
                    className="inline-flex items-center justify-center gap-1 hover:text-primary cursor-pointer whitespace-nowrap"
                    style={filters.sort === 'mec' ? { color: 'var(--accent-ink)' } : undefined}
                    title="Ordenar por Conceito MEC"
                  >
                    <span>MEC</span>
                    {filters.sort === 'mec' ? (
                      filters.sortDir === 'desc' ? (
                        <ArrowDown className="w-3 h-3 shrink-0" />
                      ) : (
                        <ArrowUp className="w-3 h-3 shrink-0" />
                      )
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-50 shrink-0" />
                    )}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
              {visibleCourses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-5 text-center text-sm text-muted">
                    Nenhum curso corresponde aos filtros selecionados.{' '}
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="underline font-medium cursor-pointer"
                      style={{ color: 'var(--accent-ink)' }}
                    >
                      Limpar filtros
                    </button>
                  </td>
                </tr>
              ) : (
                visibleCourses.map((c) => {
                  const ed = c.edicoes[yr]!;
                  const e25 = c.edicoes['2025'];
                  const isChecked = compareIds.includes(c.coCurso);
                  const isFav = favorites.has(c.coCurso);
                  const smallN = ed.avaliados !== null && ed.avaliados < 30;
                  const delta = c.delta25to26;

                  return (
                    <tr
                      key={c.coCurso}
                      onClick={() => onOpenDrawer(c.coCurso)}
                      className="rank-row cursor-pointer"
                    >
                      <td
                        className="py-3.5 pl-5 pr-2 align-middle whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onToggleCompare(c.coCurso)}
                          aria-label={`Comparar ${c.sigla} ${c.municipio}`}
                          className="ds-checkbox"
                        />
                      </td>
                      <td
                        className="py-3.5 px-2 align-middle whitespace-nowrap"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(c.coCurso);
                        }}
                      >
                        <button
                          type="button"
                          aria-label={
                            isFav ? `Remover ${c.sigla} dos favoritos` : `Favoritar ${c.sigla}`
                          }
                          className="tactile p-1.5 rounded-full hover:bg-[var(--bg-hover)] cursor-pointer inline-flex items-center justify-center"
                        >
                          <Star
                            className="w-3.5 h-3.5"
                            style={{
                              color: isFav ? 'var(--accent-primary)' : 'var(--ink-muted)',
                              fill: isFav ? 'var(--accent-primary)' : 'none',
                            }}
                          />
                        </button>
                      </td>
                      <td className="py-3.5 px-2.5 align-middle tabular-num text-xs font-semibold text-secondary whitespace-nowrap">
                        <div>{ed.rankNacional ? `${ed.rankNacional}º` : '—'}</div>
                        {isCompare && delta.rankDiff !== null && delta.rankDiff !== 0 && (
                          <div
                            className="text-[10px] font-medium whitespace-nowrap mt-0.5"
                            style={{
                              color:
                                delta.rankDiff > 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                            }}
                          >
                            {delta.rankDiff > 0
                              ? `↑\u00A0${delta.rankDiff}`
                              : `↓\u00A0${Math.abs(delta.rankDiff)}`}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 align-middle min-w-0 max-w-[360px]">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-sm text-primary">
                            {c.sigla}
                          </span>
                          <span className="text-xs text-muted" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-medium text-primary">
                            {c.municipio} ({c.uf})
                          </span>
                          {c.cebas && (
                            <span
                              className="inline-flex items-center whitespace-nowrap shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full surface-subtle text-secondary"
                              title="Instituição com certificação CEBAS"
                            >
                              CEBAS
                            </span>
                          )}
                          {smallN && (
                            <span
                              className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-fg)' }}
                              title="Turma pequena (menos de 30 concluintes avaliados): intervalo de confiança mais amplo"
                            >
                              n&nbsp;&lt;&nbsp;30
                            </span>
                          )}
                          {isCompare && delta.alertaEncolhimento && (
                            <span
                              className="tabular-num inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-fg)' }}
                              title={`Queda expressiva de concluintes avaliados entre 2025 e 2026 (${fmtDeltaPct(delta.nDiffPct)})`}
                            >
                              <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                              <span>Δn&nbsp;{fmtDeltaPct(delta.nDiffPct)}</span>
                            </span>
                          )}
                          {ed.taxaParticipacao !== null && ed.taxaParticipacao < 70 && (
                            <span
                              className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-fg)' }}
                              title={`Baixa taxa de comparecimento: apenas ${fmtPct(ed.taxaParticipacao, 0)} dos inscritos realizaram a prova`}
                            >
                              Adesão&nbsp;{fmtPct(ed.taxaParticipacao, 0)}
                            </span>
                          )}
                          {isCompare && delta.estreante2026 && (
                            <span
                              className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                              style={{
                                backgroundColor: 'var(--accent-soft)',
                                color: 'var(--accent-ink)',
                              }}
                            >
                              Estreante&nbsp;26
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted mt-0.5 truncate">
                          {c.nomeIes}
                          <span className="lg:hidden"> · {c.categoria}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 align-middle hidden lg:table-cell">
                        <span className="text-xs text-secondary">{c.categoria}</span>
                      </td>
                      <td className="py-3.5 px-3 align-middle text-right tabular-num text-xs whitespace-nowrap">
                        <div className="text-primary font-semibold">
                          {fmtInt(ed.avaliados)}
                          {ed.taxaParticipacao !== null && (
                            <span className="text-[11px] font-normal text-muted ml-1">
                              ({fmtPct(ed.taxaParticipacao, 0)})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-muted mt-0.5">
                          {ed.proficientes !== null ? `${fmtInt(ed.proficientes)}\u00A0prof.` : '—'}
                          {isCompare && delta.nDiffPct !== null ? (
                            <span className="ml-1">· Δn {fmtDeltaPct(delta.nDiffPct)}</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <span className="tabular-num text-sm font-semibold text-primary">
                            {fmtPct(ed.pctProficiencia)}
                          </span>
                          {isCompare && delta.pp !== null && (
                            <span
                              className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-[11px] px-2 py-0.5 rounded-full font-semibold"
                              style={{
                                backgroundColor:
                                  delta.pp >= 0 ? 'var(--delta-up-bg)' : 'var(--delta-down-bg)',
                                color:
                                  delta.pp >= 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                              }}
                            >
                              {fmtDeltaPp(delta.pp)}
                            </span>
                          )}
                        </div>
                        {ed.pctProficiencia !== null ? (
                          <div className="bar-track mt-1.5 w-36 ml-auto relative">
                            <div
                              className="bar-fill"
                              style={{
                                width: `${Math.min(100, ed.pctProficiencia)}%`,
                                backgroundColor: ed.conceitoMec
                                  ? `var(--c${ed.conceitoMec}-bar)`
                                  : 'var(--border-strong)',
                              }}
                            />
                            <div
                              className="absolute top-0 bottom-0 w-px"
                              style={{
                                left: `${natPct}%`,
                                backgroundColor: 'var(--ink-primary)',
                                opacity: 0.45,
                              }}
                              title={`Média Brasil (${yr}): ${fmtPct(natPct)}`}
                            />
                          </div>
                        ) : null}
                        {filters.sort === 'wilson' && ed.wilsonLower95 !== null && (
                          <div className="tabular-num text-[11px] text-muted mt-1">
                            IC95:&nbsp;{fmtPct(ed.wilsonLower95)}
                          </div>
                        )}
                        {filters.sort === 'nota' && ed.notaMedia !== null && (
                          <div className="tabular-num text-[11px] text-muted mt-1">
                            TRI:&nbsp;{fmtDec(ed.notaMedia)}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 pl-2 pr-5 align-middle text-center whitespace-nowrap">
                        <div className="inline-flex flex-col items-center gap-1">
                          <ConceptBadge
                            conceito={ed.conceitoMec}
                            status={ed.statusConceito}
                            compact
                          />
                          {isCompare &&
                            e25?.conceitoMec &&
                            ed.conceitoMec &&
                            e25.conceitoMec !== ed.conceitoMec && (
                              <span className="tabular-num text-[10px] text-muted whitespace-nowrap">
                                {e25.conceitoMec}→{ed.conceitoMec}
                              </span>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Native Mobile Course Cards (< 640px) — Zero Cramping */}
        <div className="sm:hidden divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
          {visibleCourses.length === 0 ? (
            <div className="py-12 px-5 text-center text-sm text-muted">
              Nenhum curso corresponde aos filtros selecionados.{' '}
              <button
                type="button"
                onClick={onResetFilters}
                className="underline font-medium cursor-pointer"
                style={{ color: 'var(--accent-ink)' }}
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            visibleCourses.map((c) => {
              const ed = c.edicoes[yr]!;
              const e25 = c.edicoes['2025'];
              const isChecked = compareIds.includes(c.coCurso);
              const isFav = favorites.has(c.coCurso);
              const smallN = ed.avaliados !== null && ed.avaliados < 30;
              const delta = c.delta25to26;

              return (
                <div
                  key={c.coCurso}
                  onClick={() => onOpenDrawer(c.coCurso)}
                  className="p-4 space-y-3 active:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                >
                  {/* Top Row: Rank + Course Identity + MEC Badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="tabular-num text-xs font-semibold text-secondary pt-0.5 shrink-0 whitespace-nowrap">
                        <div>{ed.rankNacional ? `${ed.rankNacional}º` : '—'}</div>
                        {isCompare && delta.rankDiff !== null && delta.rankDiff !== 0 && (
                          <div
                            className="text-[10px] font-medium whitespace-nowrap"
                            style={{
                              color:
                                delta.rankDiff > 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                            }}
                          >
                            {delta.rankDiff > 0
                              ? `↑\u00A0${delta.rankDiff}`
                              : `↓\u00A0${Math.abs(delta.rankDiff)}`}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-primary leading-snug">
                          {c.sigla}{' '}
                          <span className="font-normal text-secondary">
                            · {c.municipio} ({c.uf})
                          </span>
                        </div>
                        <div className="text-xs text-muted mt-0.5 line-clamp-1">
                          {c.nomeIes} · {c.categoria}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <ConceptBadge
                        conceito={ed.conceitoMec}
                        status={ed.statusConceito}
                        compact
                      />
                      {isCompare &&
                        e25?.conceitoMec &&
                        ed.conceitoMec &&
                        e25.conceitoMec !== ed.conceitoMec && (
                          <span className="tabular-num text-[10px] text-muted whitespace-nowrap">
                            {e25.conceitoMec}→{ed.conceitoMec}
                          </span>
                        )}
                    </div>
                  </div>

                  {/* Contextual Badges */}
                  {(c.cebas || smallN || (isCompare && (delta.alertaEncolhimento || delta.estreante2026))) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {c.cebas && (
                        <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full surface-subtle text-secondary">
                          CEBAS
                        </span>
                      )}
                      {smallN && (
                        <span
                          className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-fg)' }}
                        >
                          n&nbsp;&lt;&nbsp;30
                        </span>
                      )}
                      {isCompare && delta.alertaEncolhimento && (
                        <span
                          className="tabular-num inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-fg)' }}
                        >
                          <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                          <span>Δn&nbsp;{fmtDeltaPct(delta.nDiffPct)}</span>
                        </span>
                      )}
                      {isCompare && delta.estreante2026 && (
                        <span
                          className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-ink)',
                          }}
                        >
                          Estreante&nbsp;26
                        </span>
                      )}
                    </div>
                  )}

                  {/* Proficiency + Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="tabular-num text-base font-semibold text-primary">
                          {fmtPct(ed.pctProficiencia)}
                        </span>
                        {isCompare && delta.pp !== null && (
                          <span
                            className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 text-[11px] px-2 py-0.5 rounded-full font-semibold"
                            style={{
                              backgroundColor:
                                delta.pp >= 0 ? 'var(--delta-up-bg)' : 'var(--delta-down-bg)',
                              color:
                                delta.pp >= 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                            }}
                          >
                            {fmtDeltaPp(delta.pp)}
                          </span>
                        )}
                      </div>
                      <span className="tabular-num text-xs text-muted whitespace-nowrap">
                        n&nbsp;=&nbsp;{fmtInt(ed.avaliados)}
                        {ed.taxaParticipacao !== null
                          ? ` · Adesão\u00A0${fmtPct(ed.taxaParticipacao, 0)}`
                          : ''}
                        {filters.sort === 'wilson' && ed.wilsonLower95 !== null
                          ? ` · IC95:\u00A0${fmtPct(ed.wilsonLower95)}`
                          : filters.sort === 'nota' && ed.notaMedia !== null
                            ? ` · TRI:\u00A0${fmtDec(ed.notaMedia)}`
                            : ''}
                      </span>
                    </div>

                    {ed.pctProficiencia !== null && (
                      <div className="bar-track w-full relative">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${Math.min(100, ed.pctProficiencia)}%`,
                            backgroundColor: ed.conceitoMec
                              ? `var(--c${ed.conceitoMec}-bar)`
                              : 'var(--border-strong)',
                          }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-px"
                          style={{
                            left: `${natPct}%`,
                            backgroundColor: 'var(--ink-primary)',
                            opacity: 0.45,
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Mobile Quick Actions */}
                  <div
                    className="flex items-center gap-2 pt-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(c.coCurso)}
                      className="tactile inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium surface-subtle text-secondary cursor-pointer"
                      aria-label={isFav ? `Remover ${c.sigla} dos favoritos` : `Favoritar ${c.sigla}`}
                    >
                      <Star
                        className="w-3 h-3 shrink-0"
                        style={{
                          color: isFav ? 'var(--accent-primary)' : 'var(--ink-muted)',
                          fill: isFav ? 'var(--accent-primary)' : 'none',
                        }}
                      />
                      <span>{isFav ? 'Favorito' : 'Favoritar'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleCompare(c.coCurso)}
                      className="tactile inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer"
                      style={
                        isChecked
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
                      aria-label={`Comparar ${c.sigla} ${c.municipio}`}
                    >
                      {isChecked ? (
                        <Check className="w-3 h-3 shrink-0" />
                      ) : (
                        <Plus className="w-3 h-3 shrink-0" />
                      )}
                      <span>{isChecked ? 'Comparando' : 'Comparar'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Table Footer / Progressive Load */}
        <div className="px-5 py-3.5 surface-subtle hairline-t flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span className="tabular-num">
            Exibindo <strong className="font-semibold text-primary">{visibleCourses.length}</strong>{' '}
            de <strong className="font-semibold text-primary">{filtered.length}</strong> cursos ·
            Linha vertical na barra indica média Brasil ({fmtPct(natPct)})
          </span>
          {visibleCourses.length < filtered.length && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setPageSize((s) => s + 100)}
                className="btn-apple-secondary px-3 py-1.5 text-xs font-medium inline-flex items-center whitespace-nowrap shrink-0"
              >
                Mostrar mais (+100)
              </button>
              <button
                type="button"
                onClick={() => setPageSize(filtered.length)}
                className="tactile text-xs font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                style={{ color: 'var(--accent-ink)' }}
              >
                Mostrar todos ({filtered.length})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
