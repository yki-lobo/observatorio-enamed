import type { ConceitoStatus } from '../../types/enamed';

interface ConceptBadgeProps {
  conceito: 1 | 2 | 3 | 4 | 5 | null | undefined;
  status?: ConceitoStatus;
  compact?: boolean;
  prefix?: string;
}

export function ConceptBadge({
  conceito,
  status = 'avaliado',
  compact = false,
  prefix,
}: ConceptBadgeProps) {
  if (!conceito) {
    const label = status === 'sub_judice' ? 'Sub\u00A0judice' : 'SC';
    return (
      <span
        className={`badge-sc tabular-num inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 rounded-full font-semibold ${
          compact ? 'text-[11px] px-2.5 py-0.5' : 'text-xs px-3 py-1'
        }`}
        title={
          status === 'sub_judice'
            ? 'Resultado suspenso por decisão judicial'
            : 'Sem Conceito (n < 4 ou critérios LGPD)'
        }
      >
        {label}
      </span>
    );
  }

  return (
    <span
      className={`badge-c${conceito} tabular-num inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 rounded-full font-semibold ${
        compact ? 'text-xs px-2.5 py-0.5 min-w-[28px]' : 'text-xs px-3 py-1 min-w-[32px]'
      }`}
    >
      {prefix ? `${prefix}\u00A0${conceito}` : conceito}
    </span>
  );
}
