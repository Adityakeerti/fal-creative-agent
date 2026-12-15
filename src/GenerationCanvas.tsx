import { useEffect, useRef } from 'react';

const TAU = Math.PI * 2;
const COLORS = ['#2d261b', '#493920', '#705125', '#a7752b', '#dca745', '#f5d893'];

function cellSeed(column: number, row: number) {
  const value = Math.sin(column * 45.71 + row * 97.83) * 14831.7;
  return value - Math.floor(value);
}

export function GenerationCanvas({ label, compact = false }: { label: string; compact?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d', { alpha: compact });
    if (!element || !context) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const startedAt = performance.now();
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastPaint = -Infinity;
    let columns = 0;
    let rows = 0;
    let seeds: number[] = [];

    function paint(seconds: number) {
      if (!context || !columns || !rows) return;
      const cellWidth = width / columns;
      const cellHeight = height / rows;
      if (compact) {
        context.clearRect(0, 0, width, height);
      } else {
        context.fillStyle = '#1c170f';
        context.fillRect(0, 0, width, height);
      }

      for (let row = 0; row < rows; row++) {
        const y = (row + 0.5) / rows;
        const bend = Math.sin(y * TAU - seconds * 2.1) * 0.12;

        for (let column = 0; column < columns; column++) {
          const x = (column + 0.5) / columns;
          const seed = seeds[row * columns + column];
          const phase = x * 0.82 + y * 0.47 + bend - seconds * 0.46;
          const wave = (1 + Math.cos(phase * TAU)) / 2;
          const wake = Math.pow(wave, 2.8);
          const flicker = Math.sin(seconds * 3.8 + seed * TAU + x * 13);
          const brightness = wake * (0.84 + seed * 0.22) + flicker * 0.1;
          const tone = Math.floor(Math.max(0, Math.min(0.999, brightness)) * COLORS.length);

          const scale = 0.27 + wake * 0.62 + seed * 0.09;
          const drift = Math.sin(y * 8 - seconds * 3.3 + seed * 3) * wake * cellWidth * 0.45;
          const tileWidth = cellWidth * scale;
          const tileHeight = cellHeight * scale;

          context.fillStyle = COLORS[tone];
          if (compact) context.globalAlpha = wake * 0.52;
          context.fillRect(
            (column + 0.5) * cellWidth - tileWidth / 2 + drift,
            (row + 0.5) * cellHeight - tileHeight / 2,
            tileWidth,
            tileHeight,
          );
        }
      }
      context.globalAlpha = 1;
    }

    function tick(now: number) {
      if (now - lastPaint >= 30) {
        paint((now - startedAt) / 1000);
        lastPaint = now;
      }
      frame = requestAnimationFrame(tick);
    }

    function updateMotion() {
      cancelAnimationFrame(frame);
      if (reducedMotion.matches) paint(0.6);
      else frame = requestAnimationFrame(tick);
    }

    const observer = new ResizeObserver(([entry]) => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = entry.contentRect.width;
      height = entry.contentRect.height;
      columns = Math.max(1, Math.round(width / 10));
      rows = Math.max(1, Math.round(height / 10));
      seeds = Array.from({ length: columns * rows }, (_, index) =>
        cellSeed(index % columns, Math.floor(index / columns)));
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint(reducedMotion.matches ? 0.6 : (performance.now() - startedAt) / 1000);
    });

    observer.observe(element);
    reducedMotion.addEventListener('change', updateMotion);
    updateMotion();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reducedMotion.removeEventListener('change', updateMotion);
    };
  }, [compact]);

  if (compact) {
    return (
      <span className="generation-resolve-overlay" aria-hidden="true">
        <canvas ref={canvas} />
      </span>
    );
  }

  return (
    <div className="generation" role="status">
      <div className="generation-frame">
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <p className="generation-label">{label}</p>
    </div>
  );
}
