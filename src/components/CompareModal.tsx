import { useEffect } from 'react';
import { ImageDown, X } from 'lucide-react';
import type { CourseDetail, CourseSummary, EditionMode, ThemeMode } from '../types/enamed';
import { exportCompareCardPng } from '../utils/exportCard';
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
  theme: ThemeMode;
  onClose: () => void;
  onRemoveCourse: (coCurso: string) => void;
  onOpenDrawer: (coCurso: string) => void;
  onShowToast: (msg: string) => void;
}

export function CompareModal({
  open,
  courses,
  detailsMap,
  edition,
  theme,
  onClose,
  onRemoveCourse,
  onOpenDrawer,
  onShowToast,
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
      label: 'Conceito MEC (2025\u00A0→\u00A02026)',
      render: (c) => (
        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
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
        <span className="font-semibold whitespace-nowrap" style={{ color: 'var(--accent-ink)' }}>
          {fmtPct(c.edicoes[yr]?.pctProficiencia)}
        </span>
      ),
    },
    {
      label: 'Variação 25\u00A0→\u00A026 (Δ\u00A0pp)',
      render: (c) => {
        const pp = c.delta25to26.pp;
        if (pp === null) return '—';
        return (
          <span
            className="tabular-num inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full font-semibold"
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
      label: 'Variação de Turma (Δn\u00A0%)',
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
        return `${fmtDec(m.notaMediana)} (IQR\u00A0${fmtDec(m.iqr)})`;
      },
    },
    {
      label: 'Quartanistas 2026 (%\u00A0≥\u00A060)',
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Comparador lado a lado de cursos"
    >
      <div className="drawer-backdrop absolute inset-0" onClick={onClose} />
      <div className="relative surface-glass rounded-[20px] w-full max-w-4xl p-5 sm:p-7 space-y-5 z-10 max-h-[88vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 hairline-b pb-4">
          <div className="min-w-0">
            <h2 className="heading-apple text-xl sm:text-2xl text-primary">
              Comparador Lado a Lado ({courses.length}{' '}
              {courses.length === 1 ? 'curso' : 'cursos'})
            </h2>
            <p className="text-xs text-muted mt-1">
              Comparação direta das edições 2025 e 2026 · clique na sigla para abrir o Raio-X
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                exportCompareCardPng(courses, edition, theme);
                onShowToast('Comparativo salvo em PNG');
              }}
              className="btn-apple-secondary px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Baixar comparativo em imagem PNG"
            >
              <ImageDown className="w-3.5 h-3.5 text-secondary shrink-0" />
              <span>Salvar PNG</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="tactile p-2 rounded-full surface-subtle text-secondary hover:text-primary cursor-pointer shrink-0 inline-flex items-center justify-center"
              aria-label="Fechar comparador"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-[14px] border" style={{ borderColor: 'var(--border-hairline)' }}>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="hairline-b surface-subtle">
                <th className="py-3 px-4 font-semibold text-muted min-w-[175px]">Métrica</th>
                {courses.map((c) => (
                  <th key={c.coCurso} className="py-3 px-4 min-w-[170px]">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDrawer(c.coCurso);
                        }}
                        className="text-left hover:underline cursor-pointer min-w-0"
                      >
                        <div className="font-semibold text-primary text-sm truncate">{c.sigla}</div>
                        <div className="font-normal text-muted text-[11px] truncate">
                          {c.municipio} ({c.uf})
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveCourse(c.coCurso)}
                        className="tactile p-1 rounded-full text-muted hover:text-primary hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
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
                  <td className="py-3 px-4 text-muted font-medium">{r.label}</td>
                  {courses.map((c) => (
                    <td key={c.coCurso} className="py-3 px-4 tabular-num text-primary">
                      {r.render(c)}
                    </td>
                  ))}
                </tr>
              ))}

              {/* Areas Section */}
              <tr className="surface-subtle">
                <td
                  colSpan={courses.length + 1}
                  className="py-2.5 px-4 text-[11px] font-semibold text-muted"
                >
                  Acerto por Grande Área Médica ({yr})
                </td>
              </tr>
              {areaLabels.map((lbl, idx) => (
                <tr key={lbl}>
                  <td className="py-2.5 px-4 text-muted font-medium">{lbl}</td>
                  {courses.map((c) => {
                    const det = detailsMap?.[c.coCurso];
                    const areas =
                      yr === '2025' ? det?.['2025']?.areas : det?.['2026']?.concluintes?.areas;
                    const val = areas?.[idx];
                    return (
                      <td
                        key={c.coCurso}
                        className="py-2.5 px-4 tabular-num text-primary whitespace-nowrap"
                      >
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
