import { useEffect, useRef } from 'react';

const COLS = 24;
const ROWS = 16;

type Node = {
  dx: number;
  dy: number;
  vx: number;
  vy: number;
};

export function GenerationCanvas({ label }: { label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const nodes: Node[] = Array.from({ length: COLS * ROWS }, () => ({
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
    }));

    const pointer = { active: false, x: 0.5, y: 0.5 };
    let width = 0;
    let height = 0;
    let raf = 0;
    let simTime = 0;
    let lastTime = performance.now();

    function stepPhysics(dt: number, elapsed: number) {
      const wellX = pointer.active
        ? pointer.x * width
        : width * (0.5 + Math.sin(elapsed * 1.15) * 0.28);
      const wellY = pointer.active
        ? pointer.y * height
        : height * (0.5 + Math.cos(elapsed * 0.85) * 0.22);

      const radius = Math.min(width, height) * 0.48;
      const radiusSq = radius * radius;
      const damping = Math.exp(-5.5 * dt);

      for (let r = 1; r < ROWS - 1; r++) {
        const v = r / (ROWS - 1);
        for (let c = 1; c < COLS - 1; c++) {
          const u = c / (COLS - 1);
          const idx = r * COLS + c;
          const n = nodes[idx];

          const restX = (u * 1.08 - 0.04) * width;
          const restY = (v * 1.08 - 0.04) * height;

          const avgDx =
            (nodes[idx - 1].dx + nodes[idx + 1].dx + nodes[idx - COLS].dx + nodes[idx + COLS].dx) * 0.25;
          const avgDy =
            (nodes[idx - 1].dy + nodes[idx + 1].dy + nodes[idx - COLS].dy + nodes[idx + COLS].dy) * 0.25;

          let fx = (avgDx - n.dx) * 34 - n.dx * 6;
          let fy = (avgDy - n.dy) * 34 - n.dy * 6;

          // Gentle fabric drape & continuous wave
          const envelope = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
          fy += envelope * (65 + Math.sin(u * 5 - elapsed * 2.1 + v * 2) * 55);

          // Gravity well pull
          const px = restX + n.dx;
          const py = restY + n.dy;
          const gx = wellX - px;
          const gy = wellY - py;
          const distSq = gx * gx + gy * gy;

          if (distSq < radiusSq) {
            const falloff = 1 - distSq / radiusSq;
            const pull = falloff * falloff;
            fx += gx * pull * 3.8;
            fy += (gy * 3.8 + 240) * pull;
          }

          n.vx = (n.vx + fx * dt) * damping;
          n.vy = (n.vy + fy * dt) * damping;
          n.dx += n.vx * dt;
          n.dy += n.vy * dt;
        }
      }

      return { wellX, wellY, radius };
    }

    function drawThread(getPoint: (i: number) => [number, number], count: number) {
      if (!ctx) return;
      ctx.beginPath();
      const [x0, y0] = getPoint(0);
      ctx.moveTo(x0, y0);

      for (let i = 1; i < count - 1; i++) {
        const [x, y] = getPoint(i);
        const [nx, ny] = getPoint(i + 1);
        ctx.quadraticCurveTo(x, y, (x + nx) * 0.5, (y + ny) * 0.5);
      }

      const [xLast, yLast] = getPoint(count - 1);
      ctx.lineTo(xLast, yLast);
      ctx.stroke();
    }

    function render(wellX: number, wellY: number, radius: number) {
      if (!ctx || !width || !height) return;

      ctx.fillStyle = '#141311';
      ctx.fillRect(0, 0, width, height);

      const glow = ctx.createRadialGradient(wellX, wellY, 0, wellX, wellY, radius * 1.4);
      glow.addColorStop(0, 'rgba(229, 169, 59, 0.22)');
      glow.addColorStop(0.55, 'rgba(243, 239, 230, 0.05)');
      glow.addColorStop(1, 'rgba(20, 19, 17, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      const pos = (c: number, r: number): [number, number] => {
        const n = nodes[r * COLS + c];
        const rx = ((c / (COLS - 1)) * 1.08 - 0.04) * width;
        const ry = ((r / (ROWS - 1)) * 1.08 - 0.04) * height;
        return [rx + n.dx, ry + n.dy];
      };

      const threadGrad = ctx.createRadialGradient(wellX, wellY, 0, wellX, wellY, radius * 1.15);
      threadGrad.addColorStop(0, 'rgba(242, 193, 90, 0.42)');
      threadGrad.addColorStop(0.6, 'rgba(243, 239, 230, 0.16)');
      threadGrad.addColorStop(1, 'rgba(243, 239, 230, 0.09)');

      ctx.lineWidth = 1;
      ctx.strokeStyle = threadGrad;

      for (let r = 0; r < ROWS; r++) {
        drawThread((c) => pos(c, r), COLS);
      }
      for (let c = 0; c < COLS; c++) {
        drawThread((r) => pos(c, r), ROWS);
      }
    }

    function frame(now: number) {
      const rawDt = Math.min(0.033, (now - lastTime) / 1000);
      lastTime = now;
      // Keep motion gentler when OS/browser requests reduced motion, without freezing to a static frame
      const speed = reducedMotion.matches ? 0.35 : 1;
      const dt = rawDt * speed;
      simTime += dt;

      if (width > 0 && height > 0) {
        const { wellX, wellY, radius } = stepPhysics(dt, simTime);
        render(wellX, wellY, radius);
      }
      raf = requestAnimationFrame(frame);
    }

    function onPointerMove(e: PointerEvent) {
      const rect = canvas?.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      pointer.active = true;
      pointer.x = (e.clientX - rect.left) / rect.width;
      pointer.y = (e.clientY - rect.top) / rect.height;
    }

    function onPointerLeave() {
      pointer.active = false;
    }

    const observer = new ResizeObserver(([entry]) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = entry.contentRect.width;
      height = entry.contentRect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });

    observer.observe(canvas);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    lastTime = performance.now();
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <div className="generation" role="status">
      <div className="generation-frame">
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      <p className="generation-label">{label}</p>
    </div>
  );
}
