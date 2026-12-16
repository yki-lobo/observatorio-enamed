import type { CourseSummary, EditionMode, EditionYear, Region } from '../types/enamed';

export const REGION_LABELS: Record<Region, string> = {
  N: 'Norte',
  NE: 'Nordeste',
  CO: 'Centro-Oeste',
  SE: 'Sudeste',
  S: 'Sul',
};

export const CATEGORIES_LIST = [
  'Pública Federal',
  'Pública Estadual',
  'Pública Municipal',
  'Especial',
  'Comunitária/Confessional',
  'Privada sem fins lucrativos',
  'Privada com fins lucrativos',
];

export const AREAS_2025_LABELS = [
  'Clínica Médica',
  'Pediatria',
  'Cirurgia Geral',
  'Ginecologia e Obstetrícia',
  'Med. Família / Saúde Coletiva',
];

export const AREAS_2026_LABELS = [
  'Clínica Médica',
  'Pediatria',
  'Cirurgia Geral',
  'Ginecologia e Obstetrícia',
  'Medicina de Família e Comunidade',
  'Saúde Coletiva',
  'Saúde Mental',
];

export function fmtInt(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return Math.round(n).toLocaleString('pt-BR');
}

export function fmtPct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return `${n.toFixed(digits).replace('.', ',')}%`;
}

export function fmtDec(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return n.toFixed(digits).replace('.', ',');
}

export function fmtDeltaPp(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(1).replace('.', ',')}\u00A0pp`;
}

export function fmtDeltaPct(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(1).replace('.', ',')}%`;
}

export function activeYearForEdition(edition: EditionMode): EditionYear {
  return edition === '2025' ? '2025' : '2026';
}

export function getPrimaryMetrics(course: CourseSummary, edition: EditionMode) {
  const yr = activeYearForEdition(edition);
  return course.edicoes[yr];
}

export function conceptColorVar(conceito: number | null | undefined): string {
  if (!conceito) return '--border-strong';
  return `--c${conceito}-bar`;
}

export function exportCoursesCsv(courses: CourseSummary[], edition: EditionMode, filename: string) {
  const yr = activeYearForEdition(edition);
  const headers = [
    'CO_CURSO',
    'CO_IES',
    'SIGLA',
    'NOME_IES',
    'MUNICIPIO',
    'UF',
    'REGIAO',
    'CATEGORIA_ADMINISTRATIVA',
    'ORG_ACADEMICA',
    'CEBAS',
    `RANK_NACIONAL_${yr}`,
    `CONCEITO_MEC_${yr}`,
    `STATUS_${yr}`,
    `INSCRITOS_${yr}`,
    `AVALIADOS_${yr}`,
    `PROFICIENTES_${yr}`,
    `PCT_PROFICIENCIA_${yr}`,
    `IC_WILSON_INF_95_${yr}`,
    `NOTA_MEDIA_TRI_${yr}`,
    `NOTA_MEDIANA_${yr}`,
    'PCT_PROFICIENCIA_2025',
    'CONCEITO_MEC_2025',
    'AVALIADOS_2025',
    'PCT_PROFICIENCIA_2026',
    'CONCEITO_MEC_2026',
    'AVALIADOS_2026',
    'DELTA_PP_25_26',
    'DELTA_CONCEITO_25_26',
    'DELTA_N_PCT_25_26',
  ];

  const escape = (v: string | number | boolean | null | undefined) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    if (/[;"\n\r,]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const lines = [headers.join(';')];
  for (const c of courses) {
    const m = c.edicoes[yr];
    const e25 = c.edicoes['2025'];
    const e26 = c.edicoes['2026'];
    lines.push(
      [
        c.coCurso,
        c.coIes,
        c.sigla,
        c.nomeIes,
        c.municipio,
        c.uf,
        c.regiao,
        c.categoria,
        c.orgAcademica,
        c.cebas ? 'Sim' : 'Não',
        m?.rankNacional ?? '',
        m?.conceitoMec ?? '',
        m?.statusConceito ?? '',
        m?.inscritos ?? '',
        m?.avaliados ?? '',
        m?.proficientes ?? '',
        m?.pctProficiencia !== null && m?.pctProficiencia !== undefined
          ? m.pctProficiencia.toFixed(1).replace('.', ',')
          : '',
        m?.wilsonLower95 !== null && m?.wilsonLower95 !== undefined
          ? m.wilsonLower95.toFixed(1).replace('.', ',')
          : '',
        m?.notaMedia !== null && m?.notaMedia !== undefined
          ? m.notaMedia.toFixed(1).replace('.', ',')
          : '',
        m?.notaMediana !== null && m?.notaMediana !== undefined
          ? m.notaMediana.toFixed(1).replace('.', ',')
          : '',
        e25?.pctProficiencia !== null && e25?.pctProficiencia !== undefined
          ? e25.pctProficiencia.toFixed(1).replace('.', ',')
          : '',
        e25?.conceitoMec ?? '',
        e25?.avaliados ?? '',
        e26?.pctProficiencia !== null && e26?.pctProficiencia !== undefined
          ? e26.pctProficiencia.toFixed(1).replace('.', ',')
          : '',
        e26?.conceitoMec ?? '',
        e26?.avaliados ?? '',
        c.delta25to26.pp !== null ? c.delta25to26.pp.toFixed(1).replace('.', ',') : '',
        c.delta25to26.conceitoDiff ?? '',
        c.delta25to26.nDiffPct !== null ? c.delta25to26.nDiffPct.toFixed(1).replace('.', ',') : '',
      ]
        .map(escape)
        .join(';'),
    );
  }

  // UTF-8 BOM for clean Excel opening in Portuguese Windows/macOS
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
