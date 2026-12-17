export type Region = 'N' | 'NE' | 'CO' | 'SE' | 'S';
export type EditionYear = '2025' | '2026';
export type EditionMode = 'compare' | '2026' | '2025';
export type TabId = 'ranking' | 'evolucao' | 'analises' | 'mapa';
export type SortKey =
  | 'pct'
  | 'wilson'
  | 'nota'
  | 'deltaUp'
  | 'deltaDown'
  | 'avaliados'
  | 'mec'
  | 'participacao';
export type SortDir = 'desc' | 'asc';
export type ConceitoStatus = 'avaliado' | 'SC' | 'sub_judice';
export type ThemeMode = 'light' | 'dark';

export interface EditionMetrics {
  inscritos: number;
  avaliados: number | null;
  proficientes: number | null;
  pctProficiencia: number | null;
  conceitoMec: 1 | 2 | 3 | 4 | 5 | null;
  statusConceito: ConceitoStatus;
  taxaParticipacao: number | null;
  wilsonLower95: number | null;
  rankNacional: number | null;
  rankUf: number | null;
  notaMedia: number | null;
  notaMediana: number | null;
  notaP25: number | null;
  notaP75: number | null;
  iqr: number | null;
  triMedia: number | null;
  quartanistasN?: number | null;
  quartanistasPct60?: number | null;
}

export interface DeltaMetrics {
  pp: number | null;
  rankDiff: number | null;
  conceitoDiff: number | null;
  nDiff: number | null;
  nDiffPct: number | null;
  alertaEncolhimento: boolean;
  estreante2026: boolean;
}

export interface CourseSummary {
  coCurso: string;
  coIes: string;
  sigla: string;
  siglaOficial: string | null;
  nomeIes: string;
  municipio: string;
  uf: string;
  ufNome: string;
  regiao: Region;
  categoria: string;
  orgAcademica: string;
  cebas: boolean;
  edicoes: {
    '2025'?: EditionMetrics;
    '2026'?: EditionMetrics;
  };
  delta25to26: DeltaMetrics;
  coorteEstimadaRuido: boolean;
}

export interface CohortScoreDetail {
  totalMicro: number;
  pct60: number;
  media: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  iqr: number;
  triMedia: number;
  hist20: number[];
  areas: number[];
  areaN: number;
}

export interface CourseDetail {
  '2025'?: CohortScoreDetail;
  '2026'?: {
    arq1InscritosConcluintes: number;
    arq1InscritosQuartanistas: number;
    concluintes?: CohortScoreDetail;
    quartanistas?: CohortScoreDetail;
  };
}

export interface StateEditionStats {
  cursosAvaliados: number;
  cursosSc: number;
  inscritos: number;
  avaliados: number;
  proficientes: number;
  pctPonderada: number | null;
  pctSimples: number | null;
  notaMediaPonderada: number | null;
  conceitosDist: Record<string, number>;
  rankPonderada: number | null;
  rankSimples: number | null;
}

export interface StateSummary {
  uf: string;
  ufNome: string;
  regiao: Region;
  '2025': StateEditionStats;
  '2026': StateEditionStats;
  delta25to26: {
    ppPonderada: number | null;
    ppSimples: number | null;
    nDiffPct: number | null;
  };
}

export interface NationalEditionStats {
  cursosTotal: number;
  cursosAvaliados: number;
  cursosSc: number;
  cursosSubJudice: number;
  inscritos: number;
  avaliados: number;
  proficientes: number;
  pctPonderada: number;
  pctSimples: number;
  notaMedia: number;
  notaMediana: number;
  notaP25: number;
  notaP75: number;
  iqr: number;
  cursosC4C5: number;
  pctC4C5: number;
  cursosC1C2: number;
  pctC1C2: number;
  cursosSmallN30: number;
  cursosSmallN50: number;
  conceitosDist: { conceito: number; count: number; pct: number }[];
  hist20Pct: number[];
}

export interface CategoryStats {
  categoria: string;
  cursosAvaliados: number;
  avaliados: number;
  proficientes: number;
  pctPonderada: number;
  pctSimples: number;
  notaMedia: number | null;
}

export interface AreaMetric {
  label: string;
  items: number;
  pctAcerto: number;
}

export interface AnalyticsSummary {
  metadata: {
    extractedAt: string;
    sourceUrls: {
      enamedPortal: string;
      microdados2025: string;
      microdados2026: string;
      conceito2025: string;
      conceito2026: string;
    };
    ruidoCoorteCursos: number;
  };
  national: {
    '2025': NationalEditionStats;
    '2026': NationalEditionStats;
    delta25to26: {
      avaliadosDiff: number;
      avaliadosDiffPct: number;
      proficientesDiff: number;
      proficientesDiffPct: number;
      pctPonderadaPp: number;
      pctSimplesPp: number;
      cursosC4C5Diff: number;
      pctC4C5Pp: number;
      cursosC1C2Diff: number;
      notaMediaDiff: number;
    };
  };
  transitionMatrix: {
    pairedTotal: number;
    matrix: number[][];
    summary: Record<
      'subiu' | 'manteve' | 'caiu',
      { count: number; pct: number; medianDeltaNPct: number }
    >;
  };
  categories: {
    '2025': CategoryStats[];
    '2026': CategoryStats[];
  };
  areas: {
    areas2025: AreaMetric[];
    areas2026Concluintes: AreaMetric[];
    areas2026Quartanistas: AreaMetric[];
  };
  quartanistas2026: {
    totalValid: number;
    pct60: number;
    notaMedia: number;
    notaMediana: number;
    notaP25: number;
    notaP75: number;
    iqr: number;
    triMedia: number;
    hist20Pct: number[];
    concluintesHist20Pct: number[];
    byCategoria: {
      categoria: string;
      quartanistasN: number;
      quartanistasPct60: number | null;
      quartanistasMedia: number | null;
      concluintesN: number;
      concluintesPct60: number | null;
      concluintesMedia: number | null;
    }[];
  };
}

export interface FilterState {
  edition: EditionMode;
  tab: TabId;
  q: string;
  uf: string;
  regiao: string;
  cat: string;
  conceito: string;
  cebasOnly: boolean;
  favOnly: boolean;
  includeSc: boolean;
  shrinkOnly: boolean;
  minN: number;
  minParticipacao: number;
  sort: SortKey;
  sortDir: SortDir;
}
