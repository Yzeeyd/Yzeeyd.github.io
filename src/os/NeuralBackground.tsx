import { useEffect, useRef } from 'react';
import { usePrefs } from '@/lib/prefs';

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
  layer: number;
}
interface Pulse {
  from: number;
  to: number;
  t: number;
  hops: number;
}

/**
 * A small, cheap "neural field": drifting nodes connected by proximity.
 * Clicking the desktop fires a signal that propagates along edges. It pauses
 * when the tab is hidden and renders a single static frame when motion is
 * reduced. Purely decorative (aria-hidden).
 */
export function NeuralBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { reducedMotion, resolvedTheme } = usePrefs();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue('--accent').trim() || '#34d3a0';
    const signal = styles.getPropertyValue('--signal').trim() || '#f2b84b';
    const line = styles.getPropertyValue('--line-strong').trim() || '#33445a';

    let width = 0;
    let height = 0;
    let nodes: Node[] = [];
    const pulses: Pulse[] = [];
    let raf = 0;
    let running = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const LINK = 150;

    const seed = () => {
      const count = Math.round(Math.min(56, Math.max(18, (width * height) / 26000)));
      nodes = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.18,
        vy: (Math.random() - 0.5) * 0.18,
        layer: i % 3,
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      draw();
    };

    const neighbours = (i: number) => {
      const a = nodes[i]!;
      const out: number[] = [];
      nodes.forEach((b, j) => {
        if (j !== i && Math.hypot(a.x - b.x, a.y - b.y) < LINK) out.push(j);
      });
      return out;
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]!;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]!;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < LINK) {
            ctx.globalAlpha = (1 - d / LINK) * (resolvedTheme === 'dark' ? 0.35 : 0.45);
            ctx.strokeStyle = line;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      for (const n of nodes) {
        ctx.globalAlpha = n.layer === 0 ? 0.9 : 0.55;
        ctx.fillStyle = n.layer === 2 ? signal : accent;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.layer === 0 ? 2.2 : 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const p of pulses) {
        const a = nodes[p.from];
        const b = nodes[p.to];
        if (!a || !b) continue;
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = signal;
        ctx.beginPath();
        ctx.arc(a.x + (b.x - a.x) * p.t, a.y + (b.y - a.y) * p.t, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const step = () => {
      if (!running) return;
      for (const n of nodes) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i]!;
        p.t += 0.045;
        if (p.t >= 1) {
          pulses.splice(i, 1);
          if (p.hops > 0 && pulses.length < 60) {
            neighbours(p.to)
              .filter((j) => j !== p.from)
              .slice(0, 2)
              .forEach((j) => pulses.push({ from: p.to, to: j, t: 0, hops: p.hops - 1 }));
          }
        }
      }
      draw();
      raf = requestAnimationFrame(step);
    };

    const fire = (e: PointerEvent) => {
      if (reducedMotion || nodes.length === 0) return;
      const target = e.target as HTMLElement;
      if (target.closest('[data-window],button,a,input,[role="dialog"]')) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      let best = 0;
      let bestD = Infinity;
      nodes.forEach((n, i) => {
        const d = Math.hypot(n.x - px, n.y - py);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      neighbours(best)
        .slice(0, 3)
        .forEach((j) => pulses.push({ from: best, to: j, t: 0, hops: 4 }));
    };

    const onVisibility = () => {
      running = !document.hidden && !reducedMotion;
      cancelAnimationFrame(raf);
      if (running) raf = requestAnimationFrame(step);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const host = canvas.parentElement;
    host?.addEventListener('pointerdown', fire);
    document.addEventListener('visibilitychange', onVisibility);
    running = !reducedMotion && !document.hidden;
    if (running) raf = requestAnimationFrame(step);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      host?.removeEventListener('pointerdown', fire);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reducedMotion, resolvedTheme]);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}
