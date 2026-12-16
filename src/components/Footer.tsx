import { ExternalLink } from 'lucide-react';
import type { AnalyticsSummary } from '../types/enamed';

interface FooterProps {
  analytics: AnalyticsSummary | null;
}

export function Footer({ analytics }: FooterProps) {
  const urls = analytics?.metadata.sourceUrls;

  return (
    <footer className="hairline-t mt-12 py-8 text-xs text-secondary">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <h3 className="font-mono-num text-[11px] uppercase tracking-wider text-muted">
              Fontes Oficiais &amp; Extração
            </h3>
            <p className="leading-relaxed">
              Dados consolidados a partir dos Microdados do ENAMED 2025 e 2026 e das planilhas
              oficiais de Conceito Enade Medicina divulgadas pelo INEP/MEC em{' '}
              <span className="font-mono-num text-primary">
                {analytics?.metadata.extractedAt || '2026-12-16'}
              </span>
              .
            </p>
            {urls && (
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
                <a
                  href={urls.enamedPortal}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:underline"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  Portal ENAMED (INEP)
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={urls.conceito2026}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:underline"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  Conceito 2026 (.xlsx)
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={urls.conceito2025}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:underline"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  Conceito 2025 (.xlsx)
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="font-mono-num text-[11px] uppercase tracking-wider text-muted">
              Fórmulas &amp; Rigor Estatístico
            </h3>
            <ul className="space-y-1 leading-relaxed">
              <li>
                <strong className="text-primary">Proficiência:</strong> percentual de concluintes
                com resultado válido (<code className="font-mono-num">TP_PRES = 555</code>) e nota
                TRI ≥ 60,0.
              </li>
              <li>
                <strong className="text-primary">Escala MEC:</strong> 5 (≥90%), 4 (75–89,9%), 3
                (60–74,9%), 2 (45–59,9%), 1 (&lt;45%).
              </li>
              <li>
                <strong className="text-primary">IC de Wilson (95%):</strong> limite inferior para
                mitigar viés de amostra pequena (<code className="font-mono-num">n &lt; 30</code>).
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="font-mono-num text-[11px] uppercase tracking-wider text-muted">
              Notas de Coorte &amp; Transparência
            </h3>
            <p className="leading-relaxed">
              O cruzamento 2025 ↔ 2026 usa exclusivamente o código oficial e-MEC{' '}
              <code className="font-mono-num">CO_CURSO</code>. Em 2026, quartanistas (4º ano) são
              analisados separadamente e não compõem o Conceito MEC oficial. Painel editorial
              independente sem vínculo institucional com o INEP/MEC.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
