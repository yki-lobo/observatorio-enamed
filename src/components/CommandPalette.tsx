import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Compass, Search, Star, X } from 'lucide-react';
import type { CourseSummary, EditionMode, TabId } from '../types/enamed';
import { activeYearForEdition, fmtDeltaPp, fmtPct } from '../utils/format';
import { ConceptBadge } from './ui/ConceptBadge';

interface CommandPaletteProps {
  open: boolean;
  courses: CourseSummary[];
  favorites: Set<string>;
  edition: EditionMode;
  onClose: () => void;
  onSelectCourse: (coCurso: string) => void;
  onSelectTab: (tab: TabId) => void;
}

const TAB_ITEMS: { id: TabId; label: string; hint: string }[] = [
  { id: 'ranking', label: 'Ranking de Cursos', hint: 'Tabela, filtros e atalhos' },
  { id: 'evolucao', label: 'Evolução 25 → 26', hint: 'Correlação linear e matriz' },
  { id: 'analises', label: 'Análises & Áreas', hint: 'Internato, IQR e áreas médicas' },
  { id: 'mapa', label: 'Mapa & Estados', hint: 'Desempenho por UF e região' },
];

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function CommandPalette({
  open,
  courses,
  favorites,
  edition,
  onClose,
  onSelectCourse,
  onSelectTab,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const yr = activeYearForEdition(edition);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) {
      const favCourses = courses
        .filter((c) => favorites.has(c.coCurso))
        .slice(0, 4);
      const topCourses = [...courses]
        .filter((c) => c.edicoes[yr]?.conceitoMec != null && !favorites.has(c.coCurso))
        .sort((a, b) => (a.edicoes[yr]?.rankNacional ?? 9999) - (b.edicoes[yr]?.rankNacional ?? 9999))
        .slice(0, Math.max(4, 7 - favCourses.length));
      return [...favCourses, ...topCourses];
    }

    const tokens = q.split(/\s+/).filter(Boolean);
    const matched = courses.filter((c) => {
      const hay = normalize(
        `${c.sigla} ${c.siglaOficial || ''} ${c.nomeIes} ${c.municipio} ${c.uf} ${c.coCurso}`,
      );
      return tokens.every((t) => hay.includes(t));
    });

    matched.sort((a, b) => {
      const aSig = normalize(a.sigla).startsWith(q) ? 0 : 1;
      const bSig = normalize(b.sigla).startsWith(q) ? 0 : 1;
      if (aSig !== bSig) return aSig - bSig;
      return (a.edicoes[yr]?.rankNacional ?? 9999) - (b.edicoes[yr]?.rankNacional ?? 9999);
    });

    return matched.slice(0, 10);
  }, [courses, favorites, query, yr]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length > 0 ? (prev - 1 + results.length) % results.length : 0,
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        onSelectCourse(results[activeIndex].coCurso);
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, onSelectCourse, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 sm:px-6"
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida de cursos e seções"
    >
      <div className="drawer-backdrop absolute inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl surface-glass rounded-[20px] overflow-hidden">
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 hairline-b">
          <Search className="w-4 h-4 text-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar faculdade, sigla, cidade, UF ou código e-MEC..."
            className="w-full bg-transparent text-sm text-primary placeholder:text-muted outline-none focus:outline-none focus-visible:outline-none"
            style={{ outline: 'none' }}
            aria-label="Busca rápida"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="tactile p-1 rounded-full text-muted hover:text-primary cursor-pointer"
              aria-label="Limpar busca rápida"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="tactile px-2 py-0.5 rounded-[8px] surface-subtle text-[11px] font-medium text-muted hover:text-primary cursor-pointer shrink-0"
          >
            Esc
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-3">
          {/* Quick Tabs when query is empty */}
          {!query.trim() && (
            <div className="space-y-1.5">
              <div className="px-2 text-[11px] font-semibold text-muted flex items-center gap-1.5">
                <Compass className="w-3 h-3" />
                <span>Navegação rápida</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {TAB_ITEMS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(t.id);
                      onClose();
                    }}
                    className="tactile surface-subtle rounded-[12px] px-3 py-2 text-left hover:bg-[var(--bg-hover)] cursor-pointer flex items-center justify-between gap-2 min-w-0"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-primary truncate">{t.label}</div>
                      <div className="text-[10px] text-muted truncate">{t.hint}</div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Course Results */}
          <div className="space-y-1">
            <div className="px-2 text-[11px] font-semibold text-muted">
              {query.trim()
                ? `Cursos encontrados (${results.length})`
                : favorites.size > 0
                  ? 'Favoritos & Destaques'
                  : `Destaques do Ranking (${yr})`}
            </div>

            {results.length === 0 ? (
              <div className="px-3 py-8 text-center text-xs text-muted">
                Nenhum curso encontrado para &ldquo;{query}&rdquo;.
              </div>
            ) : (
              results.map((c, idx) => {
                const ed = c.edicoes[yr] || c.edicoes['2026'] || c.edicoes['2025'];
                const isSelected = idx === activeIndex;
                const isFav = favorites.has(c.coCurso);
                return (
                  <button
                    key={c.coCurso}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onSelectCourse(c.coCurso);
                      onClose();
                    }}
                    className="tactile w-full px-3 py-2.5 rounded-[12px] text-left flex items-center justify-between gap-3 cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isFav && (
                          <Star
                            className="w-3 h-3 shrink-0"
                            style={{
                              color: 'var(--accent-primary)',
                              fill: 'var(--accent-primary)',
                            }}
                          />
                        )}
                        <span className="text-xs font-semibold text-primary truncate">
                          {c.sigla} · {c.municipio} ({c.uf})
                        </span>
                      </div>
                      <div className="text-[11px] text-muted truncate mt-0.5">
                        {c.nomeIes} · {c.categoria}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {ed?.pctProficiencia != null && (
                        <div className="text-right tabular-num">
                          <div className="text-xs font-semibold text-primary whitespace-nowrap">
                            {fmtPct(ed.pctProficiencia)}
                          </div>
                          {c.delta25to26.pp !== null && (
                            <div
                              className="text-[10px] font-medium whitespace-nowrap"
                              style={{
                                color:
                                  c.delta25to26.pp >= 0
                                    ? 'var(--delta-up-fg)'
                                    : 'var(--delta-down-fg)',
                              }}
                            >
                              {fmtDeltaPp(c.delta25to26.pp)}
                            </div>
                          )}
                        </div>
                      )}
                      <ConceptBadge
                        conceito={ed?.conceitoMec}
                        status={ed?.statusConceito}
                        compact
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Footer keyboard hints */}
        <div className="px-4 py-2.5 surface-subtle hairline-t flex items-center justify-between gap-2 text-[11px] text-muted">
          <span>↑↓ navegar · Enter abrir Raio-X</span>
          <span className="tabular-num">{courses.length} cursos indexados</span>
        </div>
      </div>
    </div>
  );
}
