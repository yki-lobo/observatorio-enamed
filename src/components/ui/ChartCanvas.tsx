import { useEffect, useRef } from 'react';
import Chart, { type ChartConfiguration, type Plugin } from 'chart.js/auto';
import type { ThemeMode } from '../../types/enamed';

export interface ReferenceLine {
  axis: 'x' | 'y';
  value: number;
  label?: string;
  color?: string;
  dashed?: boolean;
}

interface ChartCanvasProps {
  buildConfig: (helpers: {
    cssVar: (name: string) => string;
  }) => ChartConfiguration;
  theme: ThemeMode;
  deps: unknown[];
  referenceLines?: ReferenceLine[];
  heightClass?: string;
  onPointClick?: (datasetIndex: number, index: number) => void;
  ariaLabel: string;
}

function createReferenceLinePlugin(lines: ReferenceLine[]): Plugin {
  return {
    id: 'editorialRefLines',
    afterDatasetsDraw(chart) {
      if (!lines.length) return;
      const { ctx, chartArea, scales } = chart;
      if (!chartArea) return;
      ctx.save();
      for (const line of lines) {
        const scale = line.axis === 'x' ? scales.x : scales.y;
        if (!scale) continue;
        const pos = scale.getPixelForValue(line.value);
        const color =
          line.color ||
          getComputedStyle(document.documentElement).getPropertyValue('--ink-primary').trim() ||
          '#141517';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.25;
        ctx.setLineDash(line.dashed === false ? [] : [4, 4]);
        ctx.beginPath();
        if (line.axis === 'x') {
          if (pos < chartArea.left || pos > chartArea.right) continue;
          ctx.moveTo(pos, chartArea.top);
          ctx.lineTo(pos, chartArea.bottom);
        } else {
          if (pos < chartArea.top || pos > chartArea.bottom) continue;
          ctx.moveTo(chartArea.left, pos);
          ctx.lineTo(chartArea.right, pos);
        }
        ctx.stroke();

        if (line.label) {
          ctx.setLineDash([]);
          ctx.font =
            '600 10.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif';
          const bgSurface =
            getComputedStyle(document.documentElement).getPropertyValue('--bg-surface').trim() ||
            '#FFFFFF';
          const padX = 6;
          const tw = ctx.measureText(line.label).width;
          if (line.axis === 'x') {
            const onLeft = pos > chartArea.right - 96;
            ctx.textAlign = onLeft ? 'right' : 'left';
            const xOff = onLeft ? pos - 7 : pos + 7;
            const rectX = onLeft ? xOff - tw - padX : xOff - padX;
            ctx.fillStyle = bgSurface;
            ctx.beginPath();
            ctx.roundRect(rectX, chartArea.top + 2, tw + padX * 2, 16, 8);
            ctx.fill();
            ctx.fillStyle = color;
            ctx.fillText(line.label, xOff, chartArea.top + 13.5);
          } else {
            ctx.textAlign = 'left';
            const xOff = chartArea.left + 8;
            ctx.fillStyle = bgSurface;
            ctx.beginPath();
            ctx.roundRect(xOff - padX, pos - 18, tw + padX * 2, 16, 8);
            ctx.fill();
            ctx.fillStyle = color;
            ctx.fillText(line.label, xOff, pos - 6.5);
          }
        }
      }
      ctx.restore();
    },
  };
}

export function ChartCanvas({
  buildConfig,
  theme,
  deps,
  referenceLines = [],
  heightClass = 'h-64',
  onPointClick,
  ariaLabel,
}: ChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const clickHandlerRef = useRef(onPointClick);
  clickHandlerRef.current = onPointClick;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const cssVar = (name: string) =>
      getComputedStyle(document.documentElement).getPropertyValue(name).trim();

    const config = buildConfig({ cssVar });
    if (referenceLines.length > 0) {
      config.plugins = [...(config.plugins || []), createReferenceLinePlugin(referenceLines)];
    }

    if (clickHandlerRef.current) {
      config.options = config.options || {};
      config.options.onClick = (_event, elements) => {
        if (elements.length > 0 && clickHandlerRef.current) {
          clickHandlerRef.current(elements[0].datasetIndex, elements[0].index);
        }
      };
    }

    chartRef.current = new Chart(canvas, config);

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, ...deps]);

  return (
    <div className={`relative w-full ${heightClass}`}>
      <canvas ref={canvasRef} aria-label={ariaLabel} role="img" />
    </div>
  );
}
