import { Moon, Share2, Sun } from 'lucide-react';
import type { EditionMode, TabId, ThemeMode } from '../types/enamed';

interface MastheadProps {
  edition: EditionMode;
  onEditionChange: (ed: EditionMode) => void;
  tab: TabId;
  onTabChange: (t: TabId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onShareUrl: () => void;
}

const TABS: { id: TabId; label: string }[] = [
  { id: 'ranking', label: 'Ranking de Cursos' },
  { id: 'evolucao', label: 'Evolução 25→26' },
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
}: MastheadProps) {
  return (
    <header
      className="sticky top-0 z-40 hairline-b"
      style={{
        background: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
        backdropFilter: 'blur(8px)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="py-2.5 sm:h-14 sm:py-0 flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 font-mono-num text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent-primary)', color: '#FFFFFF' }}
            >
              EN
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-editorial text-lg sm:text-xl font-semibold tracking-tight truncate">
                Observatório ENAMED
              </span>
              <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded surface-subtle text-secondary hidden md:inline">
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
                className={`seg-btn ${edition === '2025' ? 'active' : ''}`}
              >
                2025
              </button>
              <button
                type="button"
                onClick={() => onEditionChange('2026')}
                className={`seg-btn ${edition === '2026' ? 'active' : ''}`}
              >
                2026
              </button>
              <button
                type="button"
                onClick={() => onEditionChange('compare')}
                className={`seg-btn ${edition === 'compare' ? 'active' : ''}`}
              >
                Comparar 25 → 26
              </button>
            </div>

            <button
              type="button"
              onClick={onShareUrl}
              className="surface px-2.5 py-1.5 rounded-[6px] text-xs font-medium flex items-center gap-1.5 hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
              title="Copiar link com os filtros atuais"
            >
              <Share2 className="w-3.5 h-3.5 text-secondary" />
              <span className="hidden lg:inline">Compartilhar</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="surface px-2.5 py-1.5 rounded-[6px] text-xs font-medium flex items-center gap-1.5 hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
              title={
                theme === 'light'
                  ? 'Alternar para Modo Escuro Obsidiana'
                  : 'Alternar para Modo Claro Editorial'
              }
            >
              {theme === 'light' ? (
                <Moon className="w-3.5 h-3.5 text-secondary" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-secondary" />
              )}
              <span className="hidden sm:inline">
                {theme === 'light' ? 'Escuro' : 'Claro'}
              </span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          className="flex items-center gap-3.5 sm:gap-5 overflow-x-auto no-scrollbar -mb-px text-[12px] sm:text-[13px]"
          aria-label="Seções principais"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`nav-tab py-2.5 whitespace-nowrap cursor-pointer ${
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
