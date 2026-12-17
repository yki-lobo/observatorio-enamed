import { Moon, Search, Share2, Sun } from 'lucide-react';
import type { EditionMode, TabId, ThemeMode } from '../types/enamed';

interface MastheadProps {
  edition: EditionMode;
  onEditionChange: (ed: EditionMode) => void;
  tab: TabId;
  onTabChange: (t: TabId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onShareUrl: () => void;
  onOpenSearch: () => void;
}

const TABS: { id: TabId; label: string }[] = [
  { id: 'ranking', label: 'Ranking de Cursos' },
  { id: 'evolucao', label: 'Evolução\u00A025→26' },
  { id: 'analises', label: 'Análises & Áreas' },
  { id: 'mapa', label: 'Mapa & Estados' },
];

export function Masthead({
  edition,
  onEditionChange,
  tab,
  onTabChange,
  theme,
  onToggleTheme,
  onShareUrl,
  onOpenSearch,
}: MastheadProps) {
  return (
    <header
      className="sticky top-0 z-40 hairline-b"
      style={{
        background: 'var(--bg-glass)',
        backdropFilter: 'saturate(180%) blur(20px)',
        WebkitBackdropFilter: 'saturate(180%) blur(20px)',
        boxShadow: 'inset 0 -1px 0 var(--border-hairline)',
      }}
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="py-3 sm:py-3.5 flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icon.svg"
              alt="Observatório ENAMED"
              width={36}
              height={36}
              className="w-9 h-9 shrink-0 select-none"
            />
            <div className="flex items-baseline gap-2.5 min-w-0">
              <span className="heading-apple text-[17px] sm:text-[19px] text-primary truncate">
                Observatório ENAMED
              </span>
              <span className="tabular-num text-xs text-muted hidden md:inline whitespace-nowrap shrink-0">
                2025–2026 · INEP/MEC
              </span>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <div className="seg-group" role="group" aria-label="Selecionar edição">
              <button
                type="button"
                onClick={() => onEditionChange('2025')}
                className={`seg-btn tabular-num ${edition === '2025' ? 'active' : ''}`}
              >
                2025
              </button>
              <button
                type="button"
                onClick={() => onEditionChange('2026')}
                className={`seg-btn tabular-num ${edition === '2026' ? 'active' : ''}`}
              >
                2026
              </button>
              <button
                type="button"
                onClick={() => onEditionChange('compare')}
                className={`seg-btn tabular-num ${edition === 'compare' ? 'active' : ''}`}
              >
                <span>
                  <span className="hidden sm:inline">Comparar&nbsp;</span>25&nbsp;→&nbsp;26
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenSearch}
              className="btn-apple-secondary px-2.5 sm:px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Busca rápida de cursos (Ctrl+K ou ⌘K)"
              aria-label="Abrir busca rápida de cursos"
            >
              <Search className="w-3.5 h-3.5 text-secondary shrink-0" />
              <span className="hidden md:inline text-secondary">Buscar</span>
              <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded-[6px] surface-subtle text-[10px] font-semibold text-muted leading-none">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={onShareUrl}
              className="btn-apple-secondary px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Copiar link com os filtros atuais"
              aria-label="Compartilhar link com os filtros atuais"
            >
              <Share2 className="w-3.5 h-3.5 text-secondary shrink-0" />
              <span className="hidden lg:inline">Compartilhar</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="btn-apple-secondary px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title={
                theme === 'light'
                  ? 'Alternar para Modo Escuro'
                  : 'Alternar para Modo Claro'
              }
              aria-label={
                theme === 'light'
                  ? 'Alternar para Modo Escuro'
                  : 'Alternar para Modo Claro'
              }
            >
              {theme === 'light' ? (
                <Moon className="w-3.5 h-3.5 text-secondary shrink-0" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-secondary shrink-0" />
              )}
              <span className="hidden sm:inline">
                {theme === 'light' ? 'Escuro' : 'Claro'}
              </span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar -mb-px text-[13px]"
          aria-label="Seções principais"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`nav-tab py-2.5 cursor-pointer ${
                tab === t.id ? 'active' : ''
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}
