import type {
  AnalyticsSummary,
  CourseDetail,
  CourseSummary,
  EditionMode,
  EditionYear,
  ThemeMode,
} from '../types/enamed';
import {
  activeYearForEdition,
  AREAS_2025_LABELS,
  AREAS_2026_LABELS,
  fmtDec,
  fmtDeltaPct,
  fmtDeltaPp,
  fmtInt,
  fmtPct,
} from './format';

interface CardPalette {
  bg: string;
  surface: string;
  subtle: string;
  border: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  accent: string;
  accentSoft: string;
  upFg: string;
  upBg: string;
  downFg: string;
  downBg: string;
  concepts: Record<number, { fg: string; bg: string; bar: string }>;
}

function getPalette(theme: ThemeMode): CardPalette {
  if (theme === 'dark') {
    return {
      bg: '#0A0A0C',
      surface: '#1C1C1E',
      subtle: '#262629',
      border: 'rgba(255, 255, 255, 0.11)',
      inkPrimary: '#F5F5F7',
      inkSecondary: '#A1A1A6',
      inkMuted: '#8E8E93',
      accent: '#0A84FF',
      accentSoft: 'rgba(10, 132, 255, 0.18)',
      upFg: '#32D74B',
      upBg: 'rgba(50, 215, 75, 0.18)',
      downFg: '#FF6961',
      downBg: 'rgba(255, 69, 58, 0.20)',
      concepts: {
        5: { fg: '#32D74B', bg: 'rgba(50, 215, 75, 0.18)', bar: '#30D158' },
        4: { fg: '#409CFF', bg: 'rgba(10, 132, 255, 0.20)', bar: '#0A84FF' },
        3: { fg: '#FFD60A', bg: 'rgba(255, 214, 10, 0.18)', bar: '#FFD60A' },
        2: { fg: '#FF9F0A', bg: 'rgba(255, 159, 10, 0.20)', bar: '#FF9F0A' },
        1: { fg: '#FF6961', bg: 'rgba(255, 69, 58, 0.20)', bar: '#FF453A' },
      },
    };
  }
  return {
    bg: '#F5F5F7',
    surface: '#FFFFFF',
    subtle: '#F0F0F3',
    border: 'rgba(0, 0, 0, 0.08)',
    inkPrimary: '#1D1D1F',
    inkSecondary: '#6E6E73',
    inkMuted: '#86868B',
    accent: '#0071E3',
    accentSoft: 'rgba(0, 113, 227, 0.10)',
    upFg: '#1B7F37',
    upBg: 'rgba(52, 199, 89, 0.14)',
    downFg: '#C92A2A',
    downBg: 'rgba(255, 59, 48, 0.13)',
    concepts: {
      5: { fg: '#1B7F37', bg: 'rgba(52, 199, 89, 0.14)', bar: '#28A745' },
      4: { fg: '#0062CC', bg: 'rgba(0, 122, 255, 0.12)', bar: '#007AFF' },
      3: { fg: '#9A6700', bg: 'rgba(255, 179, 0, 0.16)', bar: '#D99B00' },
      2: { fg: '#B84A00', bg: 'rgba(255, 149, 0, 0.15)', bar: '#E66A00' },
      1: { fg: '#C92A2A', bg: 'rgba(255, 59, 48, 0.13)', bar: '#E03131' },
    },
  };
}

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out.trimEnd() + '…';
}

function triggerPngDownload(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 'image/png');
}

function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export function exportCourseCardPng(
  course: CourseSummary,
  detail: CourseDetail | undefined,
  analytics: AnalyticsSummary,
  year: EditionYear,
  theme: ThemeMode,
) {
  const pal = getPalette(theme);
  const ed = course.edicoes[year] || course.edicoes['2026'] || course.edicoes['2025'];
  if (!ed) return;

  const micro = year === '2025' ? detail?.['2025'] : detail?.['2026']?.concluintes;
  const areaLabels = year === '2025' ? AREAS_2025_LABELS : AREAS_2026_LABELS;
  const natAreas =
    year === '2025' ? analytics.areas.areas2025 : analytics.areas.areas2026Concluintes;
  const hasAreas = Boolean(micro && micro.areas.length > 0);

  const W = 1200;
  const H = hasAreas ? 780 : 470;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  // Canvas backdrop + subtle Apple atmospheric top glow
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.5, 0, 20, W * 0.5, 0, W * 0.75);
  glow.addColorStop(0, theme === 'dark' ? 'rgba(10, 132, 255, 0.14)' : 'rgba(0, 113, 227, 0.08)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Main surface card
  const pad = 40;
  const cardX = pad;
  const cardY = pad;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;

  roundRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = pal.surface;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = pal.border;
  ctx.stroke();

  const innerX = cardX + 44;
  const innerW = cardW - 88;
  let y = cardY + 46;

  // Brand top line
  ctx.fillStyle = pal.accent;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`OBSERVATÓRIO ENAMED · RAIO-X ${year} · INEP/MEC`, innerX, y);

  // Concept MEC badge top-right
  const cMec = ed.conceitoMec;
  const badgeText = cMec
    ? `Conceito MEC ${cMec}`
    : ed.statusConceito === 'sub_judice'
      ? 'Sub judice'
      : 'Sem Conceito';
  ctx.font = `700 16px ${FONT}`;
  const badgeW = ctx.measureText(badgeText).width + 32;
  const badgeX = innerX + innerW - badgeW;
  const cStyle = cMec
    ? pal.concepts[cMec]
    : { fg: pal.inkSecondary, bg: pal.subtle, bar: pal.inkMuted };
  roundRect(ctx, badgeX, y - 22, badgeW, 34, 17);
  ctx.fillStyle = cStyle.bg;
  ctx.fill();
  ctx.fillStyle = cStyle.fg;
  ctx.fillText(badgeText, badgeX + 16, y);

  y += 42;

  // Course Title
  ctx.fillStyle = pal.inkPrimary;
  ctx.font = `700 34px ${FONT}`;
  const titleStr = truncateText(ctx, `${course.sigla} · ${course.municipio} (${course.uf})`, innerW);
  ctx.fillText(titleStr, innerX, y);

  y += 28;
  ctx.fillStyle = pal.inkSecondary;
  ctx.font = `500 16px ${FONT}`;
  ctx.fillText(
    truncateText(ctx, `${course.nomeIes} · ${course.categoria}`, innerW),
    innerX,
    y,
  );

  y += 22;
  ctx.fillStyle = pal.inkMuted;
  ctx.font = `500 13px ${FONT}`;
  ctx.fillText(`CO_CURSO: ${course.coCurso} · ${course.orgAcademica}${course.cebas ? ' · CEBAS' : ''}`, innerX, y);

  // Divider
  y += 24;
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();

  // 4 KPI Cards Row
  y += 26;
  const kpiGap = 16;
  const kpiW = (innerW - kpiGap * 3) / 4;
  const kpiH = 114;

  const delta = course.delta25to26;
  const kpis = [
    {
      label: `Proficiência (${year})`,
      value: fmtPct(ed.pctProficiencia),
      sub:
        delta.pp !== null
          ? `25→26: ${fmtDeltaPp(delta.pp)}`
          : `Brasil: ${fmtPct(analytics.national[year].pctPonderada)}`,
      accent: true,
    },
    {
      label: 'Avaliados & Adesão',
      value: fmtInt(ed.avaliados),
      sub: `${fmtInt(ed.proficientes)} prof. · Adesão ${fmtPct(ed.taxaParticipacao, 0)}`,
      accent: false,
    },
    {
      label: 'Nota Mediana (TRI)',
      value: fmtDec(ed.notaMediana),
      sub: `Média ${fmtDec(ed.notaMedia)} · IQR ${fmtDec(ed.iqr)}`,
      accent: false,
    },
    {
      label: 'Ranking & IC95%',
      value: ed.rankNacional ? `#${ed.rankNacional}` : '—',
      sub: `${ed.rankUf ? `#${ed.rankUf} ${course.uf}` : '—'} · IC95 ≥ ${fmtPct(ed.wilsonLower95)}`,
      accent: false,
    },
  ];

  kpis.forEach((k, idx) => {
    const x = innerX + idx * (kpiW + kpiGap);
    roundRect(ctx, x, y, kpiW, kpiH, 16);
    ctx.fillStyle = pal.subtle;
    ctx.fill();

    ctx.fillStyle = pal.inkMuted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(k.label, x + 18, y + 28);

    ctx.fillStyle = k.accent ? pal.accent : pal.inkPrimary;
    ctx.font = `700 32px ${FONT}`;
    ctx.fillText(k.value, x + 18, y + 69);

    ctx.fillStyle = pal.inkSecondary;
    ctx.font = `500 13px ${FONT}`;
    ctx.fillText(truncateText(ctx, k.sub, kpiW - 36), x + 18, y + 95);
  });

  y += kpiH + 34;

  // Grandes Áreas Médicas breakdown (if microdata loaded)
  if (hasAreas && micro) {
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(`Desempenho por Grande Área Médica (${year})`, innerX, y);

    ctx.fillStyle = pal.inkMuted;
    ctx.font = `500 13px ${FONT}`;
    const refText = 'Traço vertical = média nacional';
    ctx.fillText(refText, innerX + innerW - ctx.measureText(refText).width, y);

    y += 24;
    const rowH = 38;
    micro.areas.forEach((pct, idx) => {
      const natVal = natAreas[idx]?.pctAcerto ?? 0;
      const diff = Math.round((pct - natVal) * 10) / 10;
      const label = areaLabels[idx] || `Área ${idx + 1}`;

      ctx.fillStyle = pal.inkPrimary;
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText(label, innerX, y + 12);

      const diffStr = `${diff >= 0 ? '+' : ''}${fmtDec(diff)} pp`;
      const pctStr = fmtPct(pct);
      ctx.font = `600 14px ${FONT}`;
      const diffW = ctx.measureText(diffStr).width;
      const pctW = ctx.measureText(pctStr).width;

      ctx.fillStyle = diff >= 0 ? pal.upFg : pal.downFg;
      ctx.fillText(diffStr, innerX + innerW - diffW, y + 12);

      ctx.fillStyle = pct >= natVal ? pal.accent : pal.inkPrimary;
      ctx.fillText(pctStr, innerX + innerW - diffW - pctW - 10, y + 12);

      // Bar track
      const barY = y + 20;
      const barH = 8;
      roundRect(ctx, innerX, barY, innerW, barH, 4);
      ctx.fillStyle = pal.subtle;
      ctx.fill();

      roundRect(ctx, innerX, barY, Math.max(6, (innerW * Math.min(100, pct)) / 100), barH, 4);
      ctx.fillStyle = pct >= natVal ? pal.accent : pal.inkMuted;
      ctx.fill();

      // National vertical tick
      const natX = innerX + (innerW * Math.min(100, natVal)) / 100;
      ctx.fillStyle = pal.inkPrimary;
      ctx.fillRect(natX - 1, barY - 2, 2, barH + 4);

      y += rowH;
    });
  }

  // Footer attribution
  const footY = cardY + cardH - 26;
  ctx.fillStyle = pal.inkMuted;
  ctx.font = `500 13px ${FONT}`;
  ctx.fillText('Observatório ENAMED · Painel independente sobre microdados oficiais INEP/MEC', innerX, footY);
  const stamp = `Edição ${year}`;
  ctx.fillText(stamp, innerX + innerW - ctx.measureText(stamp).width, footY);

  const fname = `observatorio_enamed_${slugify(course.sigla)}_${course.uf.toLowerCase()}_${year}.png`;
  triggerPngDownload(canvas, fname);
}

export function exportCompareCardPng(
  courses: CourseSummary[],
  edition: EditionMode,
  theme: ThemeMode,
) {
  if (courses.length === 0) return;
  const pal = getPalette(theme);
  const yr = activeYearForEdition(edition);

  const W = 1280;
  const rowDefs: { label: string; getVal: (c: CourseSummary) => string }[] = [
    { label: 'Campus / UF', getVal: (c) => `${c.municipio} (${c.uf})` },
    { label: 'Categoria', getVal: (c) => c.categoria },
    {
      label: 'Conceito MEC (25 → 26)',
      getVal: (c) =>
        `C${c.edicoes['2025']?.conceitoMec ?? '—'} → C${c.edicoes['2026']?.conceitoMec ?? '—'}`,
    },
    { label: `Proficiência (${yr})`, getVal: (c) => fmtPct(c.edicoes[yr]?.pctProficiencia) },
    { label: 'Variação 25 → 26', getVal: (c) => fmtDeltaPp(c.delta25to26.pp) },
    {
      label: `Ranking Nacional (${yr})`,
      getVal: (c) => (c.edicoes[yr]?.rankNacional ? `#${c.edicoes[yr]?.rankNacional}` : '—'),
    },
    {
      label: `Avaliados (${yr})`,
      getVal: (c) =>
        `${fmtInt(c.edicoes[yr]?.avaliados)} (${fmtDeltaPct(c.delta25to26.nDiffPct)})`,
    },
    { label: `Taxa de Adesão (${yr})`, getVal: (c) => fmtPct(c.edicoes[yr]?.taxaParticipacao) },
    {
      label: `Mediana & IQR (${yr})`,
      getVal: (c) =>
        c.edicoes[yr]?.notaMediana != null
          ? `${fmtDec(c.edicoes[yr]?.notaMediana)} (IQR ${fmtDec(c.edicoes[yr]?.iqr)})`
          : '—',
    },
    {
      label: 'Quartanistas 2026 (≥60)',
      getVal: (c) =>
        c.edicoes['2026']?.quartanistasN
          ? `${fmtPct(c.edicoes['2026']?.quartanistasPct60)} (n=${fmtInt(c.edicoes['2026']?.quartanistasN)})`
          : '—',
    },
  ];

  const rowH = 44;
  const headerH = 195;
  const footerH = 72;
  const H = headerH + rowDefs.length * rowH + footerH + 80;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.5, 0, 20, W * 0.5, 0, W * 0.7);
  glow.addColorStop(0, theme === 'dark' ? 'rgba(10, 132, 255, 0.14)' : 'rgba(0, 113, 227, 0.08)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const pad = 36;
  const cardX = pad;
  const cardY = pad;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;
  roundRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = pal.surface;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = pal.border;
  ctx.stroke();

  const innerX = cardX + 40;
  const innerW = cardW - 80;
  let y = cardY + 46;

  ctx.fillStyle = pal.accent;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`OBSERVATÓRIO ENAMED · COMPARATIVO LADO A LADO · EDIÇÃO ${yr}`, innerX, y);

  y += 38;
  ctx.fillStyle = pal.inkPrimary;
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText(
    truncateText(ctx, courses.map((c) => c.sigla).join('  vs.  '), innerW),
    innerX,
    y,
  );

  y += 30;
  const labelColW = 240;
  const courseColW = (innerW - labelColW) / courses.length;

  // Table header band
  roundRect(ctx, innerX, y, innerW, 56, 14);
  ctx.fillStyle = pal.subtle;
  ctx.fill();

  ctx.fillStyle = pal.inkMuted;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText('Métrica', innerX + 18, y + 33);

  courses.forEach((c, idx) => {
    const colX = innerX + labelColW + idx * courseColW;
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(truncateText(ctx, c.sigla, courseColW - 24), colX + 12, y + 25);
    ctx.fillStyle = pal.inkMuted;
    ctx.font = `500 12px ${FONT}`;
    ctx.fillText(truncateText(ctx, `${c.municipio} (${c.uf})`, courseColW - 24), colX + 12, y + 44);
  });

  y += 66;

  rowDefs.forEach((row, rIdx) => {
    if (rIdx % 2 === 1) {
      roundRect(ctx, innerX, y, innerW, rowH, 10);
      ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.022)';
      ctx.fill();
    }
    ctx.fillStyle = pal.inkSecondary;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(row.label, innerX + 18, y + 27);

    courses.forEach((c, cIdx) => {
      const colX = innerX + labelColW + cIdx * courseColW;
      const val = row.getVal(c);
      ctx.fillStyle = rIdx === 3 ? pal.accent : pal.inkPrimary;
      ctx.font = rIdx === 3 || rIdx === 4 ? `700 15px ${FONT}` : `500 14px ${FONT}`;
      ctx.fillText(truncateText(ctx, val, courseColW - 24), colX + 12, y + 27);
    });
    y += rowH;
  });

  const footY = cardY + cardH - 26;
  ctx.fillStyle = pal.inkMuted;
  ctx.font = `500 13px ${FONT}`;
  ctx.fillText(
    'Observatório ENAMED · Microdados Oficiais INEP/MEC (2025–2026)',
    innerX,
    footY,
  );

  const fname = `observatorio_enamed_comparativo_${courses.map((c) => slugify(c.sigla)).join('_vs_')}.png`;
  triggerPngDownload(canvas, fname);
}
