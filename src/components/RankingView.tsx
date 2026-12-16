import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  Download,
  Info,
  Search,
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
  { value: 'deltaUp', label: 'Maior Alta 25→26' },
  { value: 'deltaDown', label: 'Maior Queda 25→26' },
  { value: 'avaliados', label: 'Nº de Avaliados' },
];

const CONCEPT_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Conceito: Todos' },
  { value: '5', label: 'Conceito 5 (≥ 90%)' },
  { value: '4', label: 'Conceito 4 (75–89%)' },
  { value: '3', label: 'Conceito 3 (60–74%)' },
  { value: '2', label: 'Conceito 2 (45–59%)' },
  { value: '1', label: 'Conceito 1 (< 45%)' },
  { value: '4-5', label: 'Conceitos 4 ou 5 (Alto)', group: 'Agrupamentos' },
  { value: '1-2', label: 'Conceitos 1 ou 2 (Insatisfatório)', group: 'Agrupamentos' },
];

const CATEGORY_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Categoria: Todas' },
  { value: 'Pública Federal', label: 'Pública Federal' },
  { value: 'Pública Estadual', label: 'Pública Estadual' },
  { value: 'Pública Municipal', label: 'Pública Municipal' },
  { value: 'Especial', label: 'Especial' },
  { value: 'Comunitária/Confessional', label: 'Comunitária / Confessional' },
  { value: 'Privada sem fins lucrativos', label: 'Privada sem fins lucrativos' },
  { value: 'Privada com fins lucrativos', label: 'Privada com fins lucrativos' },
];

export function RankingView({
  courses,
  states,
  analytics,
  filters,
  onUpdateFilter,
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
      if (filters.cat !== 'all' && c.categoria !== filters.cat) return false;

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
      if (filters.minN > 0 && (ed.avaliados ?? 0) < filters.minN) return false;
      return true;
    });

    const sortKey: SortKey = filters.sort;
    list.sort((a, b) => {
      const ea = a.edicoes[yr];
      const eb = b.edicoes[yr];
      const aEval = ea?.conceitoMec != null ? 1 : 0;
      const bEval = eb?.conceitoMec != null ? 1 : 0;
      if (aEval !== bEval) return bEval - aEval;

      if (sortKey === 'wilson') {
        const wa = ea?.wilsonLower95 ?? -1;
        const wb = eb?.wilsonLower95 ?? -1;
        if (wb !== wa) return wb - wa;
      } else if (sortKey === 'nota') {
        const na = ea?.notaMedia ?? -1;
        const nb = eb?.notaMedia ?? -1;
        if (nb !== na) return nb - na;
      } else if (sortKey === 'avaliados') {
        const na = ea?.avaliados ?? -1;
        const nb = eb?.avaliados ?? -1;
        if (nb !== na) return nb - na;
      } else if (sortKey === 'deltaUp') {
        const da = a.delta25to26.pp ?? -999;
        const db = b.delta25to26.pp ?? -999;
        if (db !== da) return db - da;
      } else if (sortKey === 'deltaDown') {
        const da = a.delta25to26.pp ?? 999;
        const db = b.delta25to26.pp ?? 999;
        if (da !== db) return da - db;
      }

      const ra = ea?.rankNacional ?? 9999;
      const rb = eb?.rankNacional ?? 9999;
      if (ra !== rb) return ra - rb;
      return (eb?.avaliados ?? 0) - (ea?.avaliados ?? 0);
    });

    return list;
  }, [courses, filters, yr, favorites]);

  const hasActiveFilters =
    filters.q.trim() !== '' ||
    filters.uf !== 'all' ||
    filters.regiao !== 'all' ||
    filters.cat !== 'all' ||
    filters.conceito !== 'all' ||
    filters.cebasOnly ||
    filters.favOnly ||
    filters.includeSc ||
    filters.minN > 0;

  const visibleCourses = filtered.slice(0, pageSize);
  const natPct = analytics.national[yr].pctPonderada;

  return (
    <div className="space-y-4">
      {/* Methodological Context Strip in Compare Mode */}
      {isCompare && !contextDismissed && (
        <div
          className="rounded-[8px] px-3.5 py-2.5 text-xs flex items-start justify-between gap-3"
          style={{
            backgroundColor: 'var(--warn-bg)',
            color: 'var(--warn-fg)',
            border: '1px solid var(--warn-border)',
          }}
        >
          <div className="flex items-start gap-2 leading-relaxed">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              <strong>Nota metodológica 2025 → 2026:</strong> o total de concluintes avaliados
              caiu <span className="font-mono-num font-semibold">-31,3%</span> entre 2025 e 2026
              (de 39.005 para 26.796). Cursos com redução acentuada de turma (
              <span className="font-mono-num">Δn ≤ -35%</span>) recebem sinalizador discreto ao
              lado do campus. Quartanistas (4º ano) não integram o Conceito MEC e aparecem no
              Raio-X e em Análises.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setContextDismissed(true)}
            className="p-0.5 rounded hover:opacity-75 cursor-pointer shrink-0"
            aria-label="Dispensar nota metodológica"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="surface rounded-[10px] p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          {/* Search */}
          <div className="lg:col-span-4 relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => {
                onUpdateFilter('q', e.target.value);
                setPageSize(60);
              }}
              placeholder="Buscar IES, sigla, cidade ou código e-MEC..."
              aria-label="Buscar instituição, cidade ou código"
              className="ds-input w-full pl-9 pr-7"
            />
            {filters.q && (
              <button
                type="button"
                onClick={() => onUpdateFilter('q', '')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-primary cursor-pointer"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-2">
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

          <div className="lg:col-span-2">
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

          <div className="lg:col-span-2">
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

          <div className="lg:col-span-2">
            <CustomSelect
              value={filters.sort}
              options={SORT_OPTIONS}
              onChange={(v) => onUpdateFilter('sort', v as SortKey)}
              ariaLabel="Ordenar ranking"
            />
          </div>
        </div>

        {/* Secondary Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 hairline-t">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 surface-subtle rounded-[6px] px-2.5 py-1">
              <label
                htmlFor="minNFilter"
                className="text-[11px] font-mono-num uppercase text-muted whitespace-nowrap"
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
                className="w-24 ds-range cursor-pointer"
              />
              <span className="font-mono-num text-xs font-semibold w-7 text-right">
                {filters.minN}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onUpdateFilter('cebasOnly', !filters.cebasOnly)}
              className={`px-2.5 py-1 rounded-[6px] text-xs font-medium border cursor-pointer transition-colors ${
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
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-xs font-medium border cursor-pointer transition-colors ${
                filters.favOnly
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-secondary hover:text-primary'
              }`}
            >
              <Star className="w-3 h-3" />
              Favoritos ({favorites.size})
            </button>

            <button
              type="button"
              onClick={() => onUpdateFilter('includeSc', !filters.includeSc)}
              className={`px-2.5 py-1 rounded-[6px] text-xs font-medium border cursor-pointer transition-colors ${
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
                className="text-xs text-muted hover:text-primary underline cursor-pointer px-1"
              >
                Limpar
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[11px] text-muted">
              {fmtInt(filtered.length)} {filtered.length === 1 ? 'curso' : 'cursos'}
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
              className="surface px-2.5 py-1 rounded-[6px] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-secondary" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* Inline MEC Concept Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 hairline-t text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted mr-1">Conceito MEC:</span>
            <span className="badge-c5 font-mono-num px-1.5 py-0.5 rounded font-medium">
              5 · ≥90%
            </span>
            <span className="badge-c4 font-mono-num px-1.5 py-0.5 rounded font-medium">
              4 · 75–89%
            </span>
            <span className="badge-c3 font-mono-num px-1.5 py-0.5 rounded font-medium">
              3 · 60–74%
            </span>
            <span className="badge-c2 font-mono-num px-1.5 py-0.5 rounded font-medium">
              2 · 45–59%
            </span>
            <span className="badge-c1 font-mono-num px-1.5 py-0.5 rounded font-medium">
              1 · &lt;45%
            </span>
          </div>
          <span className="text-muted">
            Clique em qualquer curso para abrir o Raio-X (histograma, áreas e 4º ano)
          </span>
        </div>
      </div>

      {/* Main Ranking Table */}
      <div className="surface rounded-[10px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="hairline-b surface-subtle text-[11px] font-mono-num uppercase tracking-wider text-muted">
                <th className="py-2.5 pl-4 pr-1 w-9 hidden sm:table-cell" title="Comparar lado a lado">
                  Cmp
                </th>
                <th className="py-2.5 px-1.5 w-8 hidden sm:table-cell" title="Salvar favorito">
                  Fav
                </th>
                <th className="py-2.5 pl-2.5 pr-1 sm:px-2 w-10 sm:w-14">
                  <span className="inline-flex items-center gap-1">
                    #
                    {filters.sort !== 'pct' && <ArrowDownUp className="w-3 h-3 text-[var(--accent-ink)]" />}
                  </span>
                </th>
                <th className="py-2.5 px-1.5 sm:px-3">Instituição &amp; Campus</th>
                <th className="py-2.5 px-3 hidden lg:table-cell">Categoria</th>
                <th className="py-2.5 px-3 text-right hidden sm:table-cell">Avaliados</th>
                <th className="py-2.5 px-1.5 sm:px-3 text-right sm:min-w-[165px]">
                  {filters.sort === 'wilson'
                    ? 'IC95 / Prof.'
                    : filters.sort === 'nota'
                      ? 'TRI / Prof.'
                      : 'Proficiência'}
                </th>
                <th className="py-2.5 pl-1 pr-2.5 sm:pl-2 sm:pr-4 text-center w-11 sm:w-24">MEC</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
              {visibleCourses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-sm text-muted">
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
                        className="py-3 pl-4 pr-1 align-middle hidden sm:table-cell"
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
                        className="py-3 px-1.5 align-middle hidden sm:table-cell"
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
                          className="p-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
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
                      <td className="py-3 pl-2.5 pr-1 sm:px-2 align-middle font-mono-num text-xs font-semibold text-secondary">
                        {ed.rankNacional ? `${ed.rankNacional}º` : '—'}
                        {isCompare && delta.rankDiff !== null && delta.rankDiff !== 0 && (
                          <div
                            className="text-[10px] font-normal"
                            style={{
                              color:
                                delta.rankDiff > 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
                            }}
                          >
                            {delta.rankDiff > 0 ? `↑${delta.rankDiff}` : `↓${Math.abs(delta.rankDiff)}`}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-1.5 sm:px-3 align-middle min-w-0">
                        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                          <span className="font-semibold text-[13px] sm:text-sm text-primary">
                            {c.sigla}
                          </span>
                          <span className="text-xs text-muted">·</span>
                          <span className="text-xs font-medium text-primary">
                            {c.municipio} ({c.uf})
                          </span>
                          {c.cebas && (
                            <span
                              className="font-mono-num text-[10px] px-1.5 py-0.5 rounded surface-subtle text-secondary hidden sm:inline"
                              title="Instituição com certificação CEBAS"
                            >
                              CEBAS
                            </span>
                          )}
                          {smallN && (
                            <span
                              className="font-mono-num text-[10px] px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-fg)' }}
                              title="Turma pequena (menos de 30 concluintes avaliados): intervalo de confiança mais amplo"
                            >
                              n &lt; 30
                            </span>
                          )}
                          {isCompare && delta.alertaEncolhimento && (
                            <span
                              className="inline-flex items-center gap-0.5 font-mono-num text-[10px] px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-fg)' }}
                              title={`Queda expressiva de concluintes avaliados entre 2025 e 2026 (${fmtDeltaPct(delta.nDiffPct)})`}
                            >
                              <AlertTriangle className="w-2.5 h-2.5" />
                              Δn {fmtDeltaPct(delta.nDiffPct)}
                            </span>
                          )}
                          {isCompare && delta.estreante2026 && (
                            <span
                              className="font-mono-num text-[10px] px-1.5 py-0.5 rounded"
                              style={{
                                backgroundColor: 'var(--accent-soft)',
                                color: 'var(--accent-ink)',
                              }}
                            >
                              Estreante 26
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] sm:text-xs text-muted mt-0.5 line-clamp-1">
                          {c.nomeIes}
                          <span className="lg:hidden"> · {c.categoria}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 align-middle hidden lg:table-cell">
                        <span className="text-xs text-secondary">{c.categoria}</span>
                      </td>
                      <td className="py-3 px-3 align-middle text-right font-mono-num text-xs hidden sm:table-cell">
                        <div className="text-primary font-medium">{fmtInt(ed.avaliados)}</div>
                        <div className="text-[11px] text-muted">
                          {ed.proficientes !== null ? `${fmtInt(ed.proficientes)} prof.` : '—'}
                          {isCompare && delta.nDiffPct !== null ? (
                            <span className="ml-1">({fmtDeltaPct(delta.nDiffPct)})</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3 px-1.5 sm:px-3 align-middle text-right whitespace-nowrap">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-0.5 sm:gap-1.5">
                          <span className="font-mono-num text-xs sm:text-sm font-semibold text-primary">
                            {fmtPct(ed.pctProficiencia)}
                          </span>
                          {isCompare && delta.pp !== null && (
                            <span
                              className="font-mono-num text-[10px] sm:text-[11px] px-1 sm:px-1.5 py-0.5 rounded font-medium self-end sm:self-auto"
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
                        <div className="sm:hidden font-mono-num text-[10px] text-muted mt-0.5">
                          n={fmtInt(ed.avaliados)}
                        </div>
                        {ed.pctProficiencia !== null ? (
                          <div className="bar-track mt-1.5 w-32 ml-auto relative hidden sm:block">
                            <div
                              className="h-full rounded-[3px]"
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
                          <div className="font-mono-num text-[10px] text-muted mt-0.5">
                            IC95: {fmtPct(ed.wilsonLower95)}
                          </div>
                        )}
                        {filters.sort === 'nota' && ed.notaMedia !== null && (
                          <div className="font-mono-num text-[10px] text-muted mt-0.5">
                            TRI: {fmtDec(ed.notaMedia)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pl-1 pr-2.5 sm:pl-2 sm:pr-4 align-middle text-center">
                        <div className="inline-flex flex-col items-center gap-0.5">
                          <ConceptBadge
                            conceito={ed.conceitoMec}
                            status={ed.statusConceito}
                            compact
                          />
                          {isCompare &&
                            e25?.conceitoMec &&
                            ed.conceitoMec &&
                            e25.conceitoMec !== ed.conceitoMec && (
                              <span className="font-mono-num text-[10px] text-muted">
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

        {/* Table Footer / Progressive Load */}
        <div className="px-4 py-3 surface-subtle hairline-t flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            Exibindo <strong className="font-mono-num text-primary">{visibleCourses.length}</strong> de{' '}
            <strong className="font-mono-num text-primary">{filtered.length}</strong> cursos · Linha
            vertical na barra indica média Brasil ({fmtPct(natPct)})
          </span>
          {visibleCourses.length < filtered.length && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPageSize((s) => s + 100)}
                className="surface px-2.5 py-1 rounded-[6px] text-xs font-medium text-primary hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Mostrar mais (+100)
              </button>
              <button
                type="button"
                onClick={() => setPageSize(filtered.length)}
                className="text-xs font-medium hover:underline cursor-pointer"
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
