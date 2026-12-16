import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { CourseDetail, CourseSummary, EditionMode } from '../types/enamed';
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
import { ConceptBadge } from './ui/ConceptBadge';

interface CompareModalProps {
  open: boolean;
  courses: CourseSummary[];
  detailsMap: Record<string, CourseDetail> | null;
  edition: EditionMode;
  onClose: () => void;
  onRemoveCourse: (coCurso: string) => void;
  onOpenDrawer: (coCurso: string) => void;
}

export function CompareModal({
  open,
  courses,
  detailsMap,
  edition,
  onClose,
  onRemoveCourse,
  onOpenDrawer,
}: CompareModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || courses.length === 0) return null;

  const yr = activeYearForEdition(edition);
  const areaLabels = yr === '2025' ? AREAS_2025_LABELS : AREAS_2026_LABELS;

  const rows: {
    label: string;
    render: (c: CourseSummary) => React.ReactNode;
  }[] = [
    {
      label: 'Campus / UF',
      render: (c) => `${c.municipio} (${c.uf})`,
    },
    {
      label: 'Categoria Administrativa',
      render: (c) => c.categoria,
    },
    {
      label: 'Organização · CEBAS',
      render: (c) => `${c.orgAcademica} · ${c.cebas ? 'CEBAS' : 'Não'}`,
    },
    {
      label: 'Conceito MEC (2025 → 2026)',
      render: (c) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <ConceptBadge
            conceito={c.edicoes['2025']?.conceitoMec}
            status={c.edicoes['2025']?.statusConceito}
            compact
          />
          <span className="text-muted">→</span>
          <ConceptBadge
            conceito={c.edicoes['2026']?.conceitoMec}
            status={c.edicoes['2026']?.statusConceito}
            compact
          />
        </div>
      ),
    },
    {
      label: `Proficiência ${yr}`,
      render: (c) => (
        <span className="font-semibold" style={{ color: 'var(--accent-ink)' }}>
          {fmtPct(c.edicoes[yr]?.pctProficiencia)}
        </span>
      ),
    },
    {
      label: 'Variação 25 → 26 (Δ pp)',
      render: (c) => {
        const pp = c.delta25to26.pp;
        if (pp === null) return '—';
        return (
          <span
            className="px-1.5 py-0.5 rounded font-semibold"
            style={{
              backgroundColor: pp >= 0 ? 'var(--delta-up-bg)' : 'var(--delta-down-bg)',
              color: pp >= 0 ? 'var(--delta-up-fg)' : 'var(--delta-down-fg)',
            }}
          >
            {fmtDeltaPp(pp)}
          </span>
        );
      },
    },
    {
      label: `Ranking Nacional (${yr})`,
      render: (c) =>
        c.edicoes[yr]?.rankNacional ? `${c.edicoes[yr]?.rankNacional}º` : '—',
    },
    {
      label: `Avaliados / Proficientes (${yr})`,
      render: (c) => {
        const m = c.edicoes[yr];
        if (!m) return '—';
        return `${fmtInt(m.avaliados)} / ${fmtInt(m.proficientes)}`;
      },
    },
    {
      label: 'Variação de Turma (Δn %)',
      render: (c) => fmtDeltaPct(c.delta25to26.nDiffPct),
    },
    {
      label: `Taxa de Participação (${yr})`,
      render: (c) => fmtPct(c.edicoes[yr]?.taxaParticipacao),
    },
    {
      label: `IC Wilson 95% Inf. (${yr})`,
      render: (c) => fmtPct(c.edicoes[yr]?.wilsonLower95),
    },
    {
      label: `Nota Mediana (IQR) (${yr})`,
      render: (c) => {
        const m = c.edicoes[yr];
        if (!m || m.notaMediana == null) return '—';
        return `${fmtDec(m.notaMediana)} (IQR ${fmtDec(m.iqr)})`;
      },
    },
    {
      label: 'Quartanistas 2026 (% ≥ 60)',
      render: (c) => {
        const qn = c.edicoes['2026']?.quartanistasN;
        const qp = c.edicoes['2026']?.quartanistasPct60;
        if (!qn) return '—';
        return `${fmtPct(qp)} (n=${fmtInt(qn)})`;
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Comparador lado a lado de cursos"
    >
      <div className="drawer-backdrop absolute inset-0" onClick={onClose} />
      <div
        className="relative surface rounded-[10px] w-full max-w-4xl p-5 sm:p-6 space-y-4 z-10 max-h-[88vh] overflow-y-auto"
        style={{ boxShadow: '0 16px 40px rgba(0, 0, 0, 0.2)' }}
      >
        <div className="flex items-start justify-between gap-3 hairline-b pb-3">
          <div>
            <h2 className="font-editorial text-xl sm:text-2xl font-semibold">
              Comparador Lado a Lado ({courses.length} {courses.length === 1 ? 'curso' : 'cursos'})
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Comparação direta das edições 2025 e 2026 · clique na sigla para abrir o Raio-X
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[6px] surface-subtle text-secondary hover:text-primary cursor-pointer"
            aria-label="Fechar comparador"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="hairline-b surface-subtle">
                <th className="py-2.5 px-3 font-mono-num uppercase text-muted min-w-[165px]">
                  Métrica
                </th>
                {courses.map((c) => (
                  <th key={c.coCurso} className="py-2.5 px-3 min-w-[165px]">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDrawer(c.coCurso);
                        }}
                        className="text-left hover:underline cursor-pointer"
                      >
                        <div className="font-semibold text-primary text-sm">{c.sigla}</div>
                        <div className="font-normal text-muted text-[11px]">
                          {c.municipio} ({c.uf})
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveCourse(c.coCurso)}
                        className="p-0.5 rounded text-muted hover:text-primary cursor-pointer"
                        aria-label={`Remover ${c.sigla} da comparação`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
              {rows.map((r) => (
                <tr key={r.label}>
                  <td className="py-2.5 px-3 text-muted font-medium">{r.label}</td>
                  {courses.map((c) => (
                    <td key={c.coCurso} className="py-2.5 px-3 font-mono-num text-primary">
                      {r.render(c)}
                    </td>
                  ))}
                </tr>
              ))}

              {/* Areas Section */}
              <tr className="surface-subtle">
                <td
                  colSpan={courses.length + 1}
                  className="py-2 px-3 font-mono-num text-[11px] uppercase tracking-wider text-muted"
                >
                  Acerto por Grande Área Médica ({yr})
                </td>
              </tr>
              {areaLabels.map((lbl, idx) => (
                <tr key={lbl}>
                  <td className="py-2 px-3 text-muted font-medium">{lbl}</td>
                  {courses.map((c) => {
                    const det = detailsMap?.[c.coCurso];
                    const areas =
                      yr === '2025' ? det?.['2025']?.areas : det?.['2026']?.concluintes?.areas;
                    const val = areas?.[idx];
                    return (
                      <td key={c.coCurso} className="py-2 px-3 font-mono-num text-primary">
                        {val !== undefined ? fmtPct(val) : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
