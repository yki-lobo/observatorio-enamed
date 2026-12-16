import { ExternalLink, Instagram } from 'lucide-react';
import type { AnalyticsSummary } from '../types/enamed';

interface FooterProps {
  analytics: AnalyticsSummary | null;
}

export function Footer({ analytics }: FooterProps) {
  const urls = analytics?.metadata.sourceUrls;

  return (
    <footer className="hairline-t mt-12 py-10 text-xs text-secondary">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2.5 min-w-0">
            <h3 className="heading-apple text-xs text-primary">
              Fontes Oficiais &amp; Extração
            </h3>
            <p className="leading-relaxed">
              Dados consolidados a partir dos Microdados do ENAMED 2025 e 2026 e das planilhas
              oficiais de Conceito Enade Medicina divulgadas pelo INEP/MEC em{' '}
              <span className="tabular-num font-medium text-primary whitespace-nowrap">
                {analytics?.metadata.extractedAt || '2026-12-16'}
              </span>
              .
            </p>
            {urls && (
              <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
                <a
                  href={urls.enamedPortal}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 font-medium hover:underline"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  <span>Portal ENAMED (INEP)</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <a
                  href={urls.conceito2026}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 font-medium hover:underline"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  <span>Conceito 2026 (.xlsx)</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <a
                  href={urls.conceito2025}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 font-medium hover:underline"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  <span>Conceito 2025 (.xlsx)</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            )}
          </div>

          <div className="space-y-2.5 min-w-0">
            <h3 className="heading-apple text-xs text-primary">
              Fórmulas &amp; Rigor Estatístico
            </h3>
            <ul className="space-y-1.5 leading-relaxed">
              <li>
                <strong className="text-primary">Proficiência:</strong> percentual de concluintes
                com resultado válido (<code className="font-mono-code">TP_PRES&nbsp;=&nbsp;555</code>
                ) e nota TRI ≥&nbsp;60,0.
              </li>
              <li>
                <strong className="text-primary">Escala MEC:</strong> 5 (≥&nbsp;90%), 4
                (75–89,9%), 3 (60–74,9%), 2 (45–59,9%), 1 (&lt;&nbsp;45%).
              </li>
              <li>
                <strong className="text-primary">IC de Wilson (95%):</strong> limite inferior para
                mitigar viés de amostra pequena (<code className="font-mono-code">n&nbsp;&lt;&nbsp;30</code>).
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 min-w-0">
            <h3 className="heading-apple text-xs text-primary">
              Notas de Coorte &amp; Transparência
            </h3>
            <p className="leading-relaxed">
              O cruzamento 2025&nbsp;↔&nbsp;2026 usa exclusivamente o código oficial e-MEC{' '}
              <code className="font-mono-code">CO_CURSO</code>. Em 2026, quartanistas (4º&nbsp;ano)
              são analisados separadamente e não compõem o Conceito MEC oficial. Painel
              independente sem vínculo institucional com o INEP/MEC.
            </p>
          </div>
        </div>
        <div className="pt-5 hairline-t flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span>Observatório ENAMED · 2025–2026</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span>Encontrou algum erro? Reporte pelo Instagram:</span>
            <a
              href="https://www.instagram.com/k.lobo._?cnvx=MWoxcG1wcHh4aDltbg=="
              target="_blank"
              rel="noopener noreferrer"
              className="tactile inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 font-medium hover:underline"
              style={{ color: 'var(--accent-ink)' }}
            >
              <Instagram className="w-3.5 h-3.5 shrink-0" />
              <span>@k.lobo._</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
