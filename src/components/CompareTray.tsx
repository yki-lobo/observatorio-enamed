import { GitCompareArrows, X } from 'lucide-react';
import type { CourseSummary } from '../types/enamed';

interface CompareTrayProps {
  selectedCourses: CourseSummary[];
  onRemove: (coCurso: string) => void;
  onClear: () => void;
  onOpenCompare: () => void;
}

export function CompareTray({
  selectedCourses,
  onRemove,
  onClear,
  onOpenCompare,
}: CompareTrayProps) {
  if (selectedCourses.length === 0) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-3xl">
      <div
        className="surface rounded-[10px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
        style={{ boxShadow: '0 10px 30px rgba(0, 0, 0, 0.14)' }}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-mono-num text-xs text-secondary shrink-0">
            <strong className="text-primary">{selectedCourses.length}</strong>/4 selecionados:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedCourses.map((c) => (
              <span
                key={c.coCurso}
                className="inline-flex items-center gap-1 surface-subtle rounded-[5px] px-2 py-0.5 text-xs font-medium text-primary"
              >
                <span className="truncate max-w-[130px]">
                  {c.sigla} · {c.uf}
                </span>
                <button
                  type="button"
                  onClick={() => onRemove(c.coCurso)}
                  className="text-muted hover:text-primary cursor-pointer"
                  aria-label={`Remover ${c.sigla}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClear}
            className="text-xs text-muted hover:text-primary underline cursor-pointer"
          >
            Limpar
          </button>
          <button
            type="button"
            onClick={onOpenCompare}
            className="px-3 py-1.5 rounded-[6px] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent-primary)', color: '#FFFFFF' }}
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
            <span>Comparar lado a lado</span>
          </button>
        </div>
      </div>
    </div>
  );
}
