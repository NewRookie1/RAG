"use client";

import { useEffect, useRef } from "react";

type Particle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  hue: number;
  alpha: number;
  phase: number;
};

const HUES = [239, 190, 312]; // indigo, cyan, fuchsia

/**
 * Clean particle backdrop: evenly spaced round dots drifting slowly upward
 * with a gentle twinkle. No connecting lines, trails, or streaks — just a
 * neat, calm background. Rendered on a fixed canvas behind the content,
 * pauses when the tab is hidden, and stays static when the user prefers
 * reduced motion.
 */
export function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const darkScheme = window.matchMedia("(prefers-color-scheme: dark)");

    let particles: Particle[] = [];
    let raf = 0;
    let running = false;

    const seed = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      // Even grid spacing keeps the field tidy instead of random clumps.
      const spacing = Math.max(110, Math.sqrt((width * height) / 55));
      const cols = Math.max(1, Math.floor(width / spacing));
      const rows = Math.max(1, Math.floor(height / spacing));
      particles = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const jitter = spacing * 0.22;
          particles.push({
            x:
              (col + 0.5) * spacing +
              (Math.random() - 0.5) * 2 * jitter,
            y:
              (row + 0.5) * spacing +
              (Math.random() - 0.5) * 2 * jitter,
            r: 1.1 + Math.random() * 0.8,
            vx: (Math.random() - 0.5) * 0.06,
            vy: -(0.04 + Math.random() * 0.1),
            hue: HUES[Math.floor(Math.random() * HUES.length)],
            alpha: 0.5 + Math.random() * 0.35,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }
    };

    const draw = (now: number) => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const strength = darkScheme.matches ? 1 : 0.55;
      ctx.clearRect(0, 0, width, height);

      // Clean round dots only: soft halo + crisp core, gentle twinkle.
      for (const p of particles) {
        const twinkle = 0.88 + 0.12 * Math.sin(now / 1600 + p.phase);
        const alpha = p.alpha * twinkle * strength;

        ctx.fillStyle = `hsla(${p.hue}, 95%, 68%, ${alpha * 0.14})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `hsla(${p.hue}, 95%, 72%, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const step = (now: number) => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -6) p.x = width + 6;
        if (p.x > width + 6) p.x = -6;
        if (p.y < -6) p.y = height + 6;
        if (p.y > height + 6) p.y = -6;
      }
      draw(now);
      raf = requestAnimationFrame(step);
    };

    const start = () => {
      if (reducedMotion.matches || running || document.hidden) return;
      running = true;
      raf = requestAnimationFrame(step);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      draw(performance.now());
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    resize();
    start();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      stop();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
