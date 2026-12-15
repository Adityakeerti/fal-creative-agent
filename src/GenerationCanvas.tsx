import { useEffect, useRef } from 'react';

const TAU = Math.PI * 2;
const pixels = [
  '#6f8fe4',
  '#9cb8ff',
  '#c9dcff',
  '#dee9fb',
  '#e0a88e',
];

type Particle = {
  x: number;
  y: number;
  depth: number;
  phase: number;
  size: number;
  color: string;
};

function makeParticles(): Particle[] {
  return Array.from({ length: 470 }, (_, index) => {
    const phase = Math.random() * TAU;
    const radius = Math.sqrt(Math.random());
    const paletteIndex = index % 11 === 0 ? 4 : index % 4;
    return {
      x: Math.cos(phase) * radius,
      y: Math.sin(phase) * radius,
      depth: Math.random() - 0.5,
      phase,
      size: 0.75 + Math.random() * 1.9,
      color: pixels[paletteIndex],
    };
  });
}

export function GenerationCanvas({ label }: { label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const particles = makeParticles();
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastDraw = -Infinity;

    function draw(time: number) {
      if (!context) return;
      context.clearRect(0, 0, width, height);

      const scale = Math.min(width * 0.42, height * 0.54);
      const angle = time * 0.00034;
      const yaw = Math.sin(angle) * 0.29 - 0.16;
      const cosine = Math.cos(yaw);
      const sine = Math.sin(yaw);

      for (const p of particles) {
        const wave = Math.sin(angle * 4 - p.x * 4 + p.phase * 0.58);
        const scatter = 0.86 + 0.22 * wave;
        const x = p.x * 1.54 * scatter + Math.cos(angle * 1.9 + p.phase) * p.depth * 0.23;
        const y = p.y * 0.91 * scatter + Math.cos(x * 3 + angle * 2.2) * 0.1;
        const z = p.depth * 0.62 + 0.27 * wave;
        const depth = x * sine + z * cosine;
        const perspective = 2.35 / (2.35 + depth);
        const screenX = width * 0.5 + (x * cosine - z * sine) * perspective * scale;
        const screenY = height * 0.48 + (y * 0.87 + depth * 0.32) * perspective * scale;
        const size = p.size * perspective;
        context.globalAlpha = Math.max(0.12, 0.5 - depth * 0.31 + wave * 0.27);
        context.fillStyle = p.color;
        context.fillRect(screenX, screenY, size, size);
      }
      context.globalAlpha = 1;
    }

    function tick(time: number) {
      if (time - lastDraw >= 32) {
        draw(time);
        lastDraw = time;
      }
      frame = requestAnimationFrame(tick);
    }

    function updateMotion() {
      cancelAnimationFrame(frame);
      if (reducedMotion.matches) draw(900);
      else frame = requestAnimationFrame(tick);
    }

    const observer = new ResizeObserver(([entry]) => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = entry.contentRect.width;
      height = entry.contentRect.height;
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (reducedMotion.matches) draw(900);
    });

    observer.observe(element);
    reducedMotion.addEventListener('change', updateMotion);
    updateMotion();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reducedMotion.removeEventListener('change', updateMotion);
    };
  }, []);

  return <div className="generation" role="status">
    <div className="generation-frame">
      <canvas ref={canvas} aria-hidden="true" />
      <div className="frame-corners" aria-hidden="true"><i /><i /><i /><i /></div>
    </div>
    <p className="generation-label"><span className="activity-dot" aria-hidden="true" />{label}</p>
  </div>;
}
