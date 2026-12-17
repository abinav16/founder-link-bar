import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";

/**
 * Seasonal touch: soft snow and a Santa hat on the logo.
 * Runs from 1 December to 1 January only, then switches itself off.
 * Delete this file (and its line in __root.tsx) to remove it for good.
 */
import { isChristmasSeason } from "@/lib/season";
export { isChristmasSeason };

export function ChristmasTouch() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  // Never on the bar itself, which lives inside founders' own sites.
  const off = path.startsWith("/widget") || !isChristmasSeason();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (off) return;
    document.documentElement.classList.add("is-xmas");
    return () => document.documentElement.classList.remove("is-xmas");
  }, [off]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (off || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // One soft round sprite per size, drawn once: a white flake with a faint
    // blue grey edge, so it reads on white pages as well as on dark ones.
    const sprite = (r: number, soft: number) => {
      const pad = Math.ceil(r * 2 + 6);
      const c = document.createElement("canvas");
      c.width = c.height = pad * 2 * dpr;
      const g = c.getContext("2d")!;
      g.scale(dpr, dpr);
      g.shadowColor = "rgba(60, 80, 115, 0.35)";
      g.shadowBlur = 1.5 + soft * 2.5;
      const grad = g.createRadialGradient(pad - r * 0.25, pad - r * 0.25, 0, pad, pad, r);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.45, "rgba(226,234,245,0.98)");
      grad.addColorStop(0.8 - soft * 0.2, "rgba(196,210,230,0.85)");
      grad.addColorStop(1, "rgba(190,205,226,0)");
      g.fillStyle = grad;
      g.beginPath(); g.arc(pad, pad, r, 0, Math.PI * 2); g.fill();
      return { c, half: pad };
    };
    // Three depths: far flakes are small and slow, near ones big, soft and quick.
    const LAYERS = [
      { r: [0.9, 1.6], vy: [0.35, 0.6], soft: 0, a: [0.55, 0.85], share: 0.55 },
      { r: [1.8, 2.8], vy: [0.65, 1.0], soft: 0.4, a: [0.75, 0.95], share: 0.32 },
      { r: [3.4, 5.2], vy: [1.1, 1.6], soft: 1, a: [0.6, 0.85], share: 0.13 },
    ];
    const SPRITES = LAYERS.map((l) => [0, 1, 2, 3].map((k) => sprite(l.r[0] + ((l.r[1] - l.r[0]) * k) / 3, l.soft)));
    const lerp = (r: number[], t = Math.random()) => r[0] + (r[1] - r[0]) * t;
    type Flake = { x: number; y: number; layer: number; size: number; vy: number; amp: number; freq: number; phase: number; a: number };
    let flakes: Flake[] = [];
    const make = (top: boolean): Flake => {
      const pick = Math.random();
      const layer = pick < LAYERS[0].share ? 0 : pick < LAYERS[0].share + LAYERS[1].share ? 1 : 2;
      const L = LAYERS[layer];
      return {
        x: Math.random() * (w + 200) - 100,
        y: top ? -12 - Math.random() * 40 : Math.random() * h,
        layer, size: Math.floor(Math.random() * 4),
        vy: lerp(L.vy), amp: 0.3 + Math.random() * (0.6 + layer * 0.5),
        freq: 0.6 + Math.random() * 1.2, phase: Math.random() * Math.PI * 2, a: lerp(L.a),
      };
    };
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = w < 640 ? 70 : 150;
      flakes = Array.from({ length: count }, () => make(false));
    };
    resize();
    window.addEventListener("resize", resize);

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 16.7, 3);
      last = now;
      const t = now / 1000;
      // Slow breathing wind with the odd gentle gust.
      const wind = Math.sin(t * 0.21) * 0.35 + Math.sin(t * 0.53 + 1.3) * 0.18 + Math.max(0, Math.sin(t * 0.11)) ** 6 * 0.9;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.phase += 0.016 * f.freq * dt;
        f.y += f.vy * dt;
        f.x += (Math.sin(f.phase) * f.amp * 0.5 + wind * (0.5 + f.layer * 0.4)) * dt;
        if (f.y > h + 14 || f.x < -120 || f.x > w + 120) { flakes[i] = make(true); continue; }
        const sp = SPRITES[f.layer][f.size];
        ctx.globalAlpha = f.a;
        ctx.drawImage(sp.c, f.x - sp.half, f.y - sp.half, sp.half * 2, sp.half * 2);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    start();
    return () => { stop(); window.removeEventListener("resize", resize); document.removeEventListener("visibilitychange", onVis); };
  }, [off]);

  if (off) return null;
  return <canvas ref={canvasRef} className="xmas-snow" aria-hidden="true" />;
}
