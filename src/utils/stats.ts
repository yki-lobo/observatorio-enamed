import type { CourseSummary, EditionYear } from '../types/enamed';

export interface Point2D {
  x: number;
  y: number;
}

export interface LinearRegressionResult {
  n: number;
  slope: number;
  intercept: number;
  pearsonR: number;
  rSquared: number;
  spearmanRho: number;
  tStat: number;
  pValue: number;
  minX: number;
  maxX: number;
  meanX: number;
  meanY: number;
  /** Predicted change in Y for a -10% drop in X (slope * -10) */
  effectPer10PctDrop: number;
  /** Two endpoints defining the OLS line across [minX, maxX] */
  linePoints: [Point2D, Point2D];
}

export interface QuadrantSummary<T> {
  shrinkUp: T[];
  growUp: T[];
  shrinkDown: T[];
  growDown: T[];
}

export interface InternshipValueItem {
  course: CourseSummary;
  quartPct: number;
  conclPct: number;
  gainPp: number;
  quartN: number;
  conclN: number;
}

export interface HomogeneityItem {
  course: CourseSummary;
  mediana: number;
  iqr: number;
  conceitoMec: number;
}

// Lanczos approximation for ln(Gamma(z))
function logGamma(z: number): number {
  const cof = [
    76.18009172947146,
    -86.50532032941677,
    24.01409824083091,
    -1.231739572450155,
    0.1208650973866179e-2,
    -0.5395239384953e-5,
  ];
  let x = z;
  let y = z;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) {
    y += 1;
    ser += cof[j] / y;
  }
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

// Continued fraction for incomplete beta function I_x(a, b)
function betacf(a: number, b: number, x: number): number {
  const MAXIT = 200;
  const EPS = 3e-12;
  const FPMIN = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

// Regularized incomplete beta function I_x(a, b)
function regularizedBeta(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x),
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

/** Exact two-tailed p-value for a Student-t statistic with df degrees of freedom */
export function studentTTwoTailedP(tStat: number, df: number): number {
  if (!Number.isFinite(tStat) || df <= 0) return 1;
  if (tStat === 0) return 1;
  const x = df / (df + tStat * tStat);
  return Math.max(0, Math.min(1, regularizedBeta(df / 2, 0.5, x)));
}

/** Average-rank assignment (handles ties accurately for Spearman's rho) */
function averageRanks(values: number[]): number[] {
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) {
      j++;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) {
      ranks[indexed[k].i] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

function pearsonCore(xs: number[], ys: number[]): {
  r: number;
  slope: number;
  intercept: number;
  meanX: number;
  meanY: number;
} {
  const n = xs.length;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let cov = 0;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    vx += dx * dx;
    vy += dy * dy;
  }

  if (vx <= 0 || vy <= 0) {
    return { r: 0, slope: 0, intercept: meanY, meanX, meanY };
  }
  const r = Math.max(-1, Math.min(1, cov / Math.sqrt(vx * vy)));
  const slope = cov / vx;
  const intercept = meanY - slope * meanX;
  return { r, slope, intercept, meanX, meanY };
}

export function computeLinearRegression(points: Point2D[]): LinearRegressionResult | null {
  const valid = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const n = valid.length;
  if (n < 3) return null;

  const xs = valid.map((p) => p.x);
  const ys = valid.map((p) => p.y);
  const { r, slope, intercept, meanX, meanY } = pearsonCore(xs, ys);
  const spearmanRho = pearsonCore(averageRanks(xs), averageRanks(ys)).r;

  const df = n - 2;
  const denom = Math.max(1e-12, 1 - r * r);
  const tStat = r * Math.sqrt(df / denom);
  const pValue = Math.abs(r) >= 0.999999999 ? 0 : studentTTwoTailedP(tStat, df);

  let minX = xs[0];
  let maxX = xs[0];
  for (let i = 1; i < n; i++) {
    if (xs[i] < minX) minX = xs[i];
    if (xs[i] > maxX) maxX = xs[i];
  }

  return {
    n,
    slope,
    intercept,
    pearsonR: r,
    rSquared: r * r,
    spearmanRho,
    tStat,
    pValue,
    minX,
    maxX,
    meanX,
    meanY,
    effectPer10PctDrop: slope * -10,
    linePoints: [
      { x: minX, y: slope * minX + intercept },
      { x: maxX, y: slope * maxX + intercept },
    ],
  };
}

export function formatPValue(p: number): string {
  if (!Number.isFinite(p)) return '—';
  if (p < 0.0001) return '<\u00A00,0001';
  if (p < 0.001) return '<\u00A00,001';
  if (p < 0.01) return p.toFixed(3).replace('.', ',');
  return p.toFixed(2).replace('.', ',');
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function splitQuadrants<T extends Point2D>(items: T[]): QuadrantSummary<T> {
  const shrinkUp: T[] = [];
  const growUp: T[] = [];
  const shrinkDown: T[] = [];
  const growDown: T[] = [];
  for (const item of items) {
    if (item.x < 0 && item.y > 0) shrinkUp.push(item);
    else if (item.x >= 0 && item.y > 0) growUp.push(item);
    else if (item.x < 0 && item.y <= 0) shrinkDown.push(item);
    else growDown.push(item);
  }
  return { shrinkUp, growUp, shrinkDown, growDown };
}

export function computeInternshipValueAdded(
  courses: CourseSummary[],
  filter: 'all' | 'publica' | 'privada' = 'all',
  minN = 10,
): {
  items: InternshipValueItem[];
  medianGainPp: number;
  meanGainPp: number;
  topGainers: InternshipValueItem[];
} {
  const items: InternshipValueItem[] = [];
  for (const c of courses) {
    if (filter === 'publica' && !c.categoria.startsWith('Pública')) continue;
    if (filter === 'privada' && c.categoria.startsWith('Pública')) continue;
    const e26 = c.edicoes['2026'];
    if (
      !e26 ||
      e26.pctProficiencia === null ||
      e26.avaliados === null ||
      e26.avaliados < minN ||
      e26.quartanistasN == null ||
      e26.quartanistasN < minN ||
      e26.quartanistasPct60 == null
    ) {
      continue;
    }
    const gainPp = Math.round((e26.pctProficiencia - e26.quartanistasPct60) * 10) / 10;
    items.push({
      course: c,
      quartPct: e26.quartanistasPct60,
      conclPct: e26.pctProficiencia,
      gainPp,
      quartN: e26.quartanistasN,
      conclN: e26.avaliados,
    });
  }
  const gains = items.map((i) => i.gainPp);
  const medianGainPp = median(gains);
  const meanGainPp = gains.length > 0 ? gains.reduce((a, b) => a + b, 0) / gains.length : 0;
  const topGainers = [...items].sort((a, b) => b.gainPp - a.gainPp).slice(0, 8);
  return { items, medianGainPp, meanGainPp, topGainers };
}

export function computeHomogeneityMetrics(
  courses: CourseSummary[],
  yr: EditionYear,
  filter: 'all' | 'publica' | 'privada' = 'all',
  minN = 15,
): {
  items: HomogeneityItem[];
  medianNota: number;
  medianIqr: number;
  highConsistentCount: number;
} {
  const items: HomogeneityItem[] = [];
  for (const c of courses) {
    if (filter === 'publica' && !c.categoria.startsWith('Pública')) continue;
    if (filter === 'privada' && c.categoria.startsWith('Pública')) continue;
    const ed = c.edicoes[yr];
    if (
      !ed ||
      ed.conceitoMec == null ||
      ed.notaMediana == null ||
      ed.iqr == null ||
      (ed.avaliados ?? 0) < minN
    ) {
      continue;
    }
    items.push({
      course: c,
      mediana: ed.notaMediana,
      iqr: ed.iqr,
      conceitoMec: ed.conceitoMec,
    });
  }
  const medianNota = median(items.map((i) => i.mediana));
  const medianIqr = median(items.map((i) => i.iqr));
  const highConsistentCount = items.filter(
    (i) => i.mediana >= medianNota && i.iqr <= medianIqr,
  ).length;
  return { items, medianNota, medianIqr, highConsistentCount };
}

export function classifyHomogeneity(iqr: number | null | undefined): {
  label: string;
  tone: 'high' | 'mid' | 'low';
} | null {
  if (iqr == null || Number.isNaN(iqr)) return null;
  if (iqr <= 11) return { label: 'Turma homogênea', tone: 'high' };
  if (iqr <= 14.5) return { label: 'Dispersão moderada', tone: 'mid' };
  return { label: 'Alta dispersão interna', tone: 'low' };
}
