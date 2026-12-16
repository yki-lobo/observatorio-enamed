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
      <div className="surface-glass rounded-[20px] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="tabular-num text-xs text-secondary whitespace-nowrap shrink-0">
            <strong className="font-semibold text-primary">{selectedCourses.length}</strong>/4
            selecionados:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedCourses.map((c) => (
              <span
                key={c.coCurso}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 surface-subtle rounded-full px-2.5 py-1 text-xs font-medium text-primary"
              >
                <span className="truncate max-w-[130px]">
                  {c.sigla} · {c.uf}
                </span>
                <button
                  type="button"
                  onClick={() => onRemove(c.coCurso)}
                  className="tactile text-muted hover:text-primary cursor-pointer inline-flex items-center justify-center"
                  aria-label={`Remover ${c.sigla}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClear}
            className="tactile text-xs font-medium text-muted hover:text-primary underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Limpar
          </button>
          <button
            type="button"
            onClick={onOpenCompare}
            className="btn-apple-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <GitCompareArrows className="w-3.5 h-3.5 shrink-0" />
            <span>Comparar lado a lado</span>
          </button>
        </div>
      </div>
    </div>
  );
}
