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
    const label = status === 'sub_judice' ? 'Sub judice' : 'SC';
    return (
      <span
        className={`badge-sc font-mono-num inline-flex items-center justify-center rounded font-medium ${
          compact ? 'text-[11px] px-1.5 py-0.5' : 'text-xs px-2 py-0.5'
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
      className={`badge-c${conceito} font-mono-num inline-flex items-center justify-center rounded font-semibold ${
        compact ? 'text-xs px-2 py-0.5 min-w-[26px]' : 'text-xs px-2.5 py-1 min-w-[30px]'
      }`}
    >
      {prefix ? `${prefix} ${conceito}` : conceito}
    </span>
  );
}
