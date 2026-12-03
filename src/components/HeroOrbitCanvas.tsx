import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { assignHeroOrbits } from "@/lib/hero-orbits";
import { startupLogoSources } from "@/lib/startup-logo-sources";

type LogoEntry = { img: HTMLImageElement; dotIdx: number };
type Palette = {
  ink: string;
  edge: string;
  surface: string;
  soft: string;
  shadow: string;
  halo: string;
  highlight: string;
};
type Orbiter = {
  angle: number;
  speed: number;
  ringIdx: number;
  dotIdx: number;
  x: number;
  y: number;
  depth: number;
  radius: number;
  hover: number;
};
type BadgeCache = { signature: string; canvas: HTMLCanvasElement };

const SPRITE_SIZE = 96;
const SPRITE_RADIUS = 30;
const RING_TILT = [-0.12, 0.08, -0.055, 0.105];
const RING_SQUASH = [0.72, 0.68, 0.64, 0.6];

function badgeSprite(img: HTMLImageElement, palette: Palette) {
  const sprite = document.createElement("canvas");
  sprite.width = SPRITE_SIZE;
  sprite.height = SPRITE_SIZE;
  const ctx = sprite.getContext("2d");
  if (!ctx) return sprite;

  const c = SPRITE_SIZE / 2;
  const r = SPRITE_RADIUS;

  // A soft, offset shadow and a second tight contact shadow make each logo
  // feel like a small object hovering above the page rather than a flat icon.
  ctx.save();
  ctx.shadowColor = palette.shadow;
  ctx.shadowBlur = 13;
  ctx.shadowOffsetY = 7;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.restore();

  const porcelain = ctx.createRadialGradient(c - r * 0.42, c - r * 0.5, 1, c, c, r * 1.15);
  porcelain.addColorStop(0, palette.highlight);
  porcelain.addColorStop(0.58, palette.surface);
  porcelain.addColorStop(1, palette.soft);
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fillStyle = porcelain;
  ctx.fill();

  if (img.complete && img.naturalWidth > 0) {
    const inner = r - 3;
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, inner, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, c - inner, c - inner, inner * 2, inner * 2);
    ctx.restore();
  } else {
    // StartupBar's capsule remains a graceful fallback while favicons load.
    ctx.beginPath();
    ctx.roundRect(c - 11, c - 3.5, 22, 7, 4);
    ctx.fillStyle = palette.ink;
    ctx.fill();
  }

  const rim = ctx.createLinearGradient(c - r, c - r, c + r, c + r);
  rim.addColorStop(0, palette.highlight);
  rim.addColorStop(0.42, palette.edge);
  rim.addColorStop(0.7, palette.highlight);
  rim.addColorStop(1, palette.edge);
  ctx.beginPath();
  ctx.arc(c, c, r - 0.65, 0, Math.PI * 2);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // A restrained specular streak gives the circular rim a polished finish.
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, r - 2, Math.PI * 1.08, Math.PI * 1.63);
  ctx.strokeStyle = palette.highlight;
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.shadowColor = palette.highlight;
  ctx.shadowBlur = 4;
  ctx.stroke();
  ctx.restore();

  return sprite;
}

export function HeroOrbitCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logosRef = useRef<LogoEntry[]>([]);

  useEffect(() => {
    let cancelled = false;
    supabase.from("startups").select("website_url,logo_url").eq("status", "approved").then(({ data }) => {
      if (cancelled || !data || data.length === 0) return;
      logosRef.current = data.map((startup, index) => {
        const img = new Image();
        const sources = startupLogoSources(startup.website_url || "", startup.logo_url);
        let sourceIndex = 0;
        img.onerror = () => {
          const next = sources[++sourceIndex];
          if (!cancelled && next) img.src = next;
          else img.onerror = null;
        };
        const first = sources[0];
        if (first) img.src = first;
        return { img, dotIdx: index };
      });
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const styles = getComputedStyle(canvas);
    const readColor = (name: string) => styles.getPropertyValue(name).trim();
    const palette: Palette = {
      ink: readColor("--hero-orbit-ink"),
      edge: readColor("--hero-orbit-edge"),
      surface: readColor("--hero-surface"),
      soft: readColor("--hero-soft"),
      shadow: readColor("--hero-orbit-shadow"),
      halo: readColor("--hero-orbit-halo"),
      highlight: readColor("--hero-orbit-highlight"),
    };
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mouse = { x: -999, y: -999, targetX: 0, targetY: 0, xSmooth: 0, ySmooth: 0, inside: false };
    const badges = new Map<number, BadgeCache>();
    let orbiters: Orbiter[] = [];
    let rings = [190, 290, 390, 490];
    let width = 0;
    let height = 0;
    let animationId = 0;
    let previousTime = performance.now();
    let copyRect = { left: 0, top: 0, width: 0, height: 0 };
    let sectionVisible = true;

    const measureCopy = () => {
      const copy = canvas.parentElement?.querySelector<HTMLElement>(".hero-copy");
      if (!copy) return;
      const canvasBounds = canvas.getBoundingClientRect();
      const bounds = copy.getBoundingClientRect();
      copyRect = {
        left: bounds.left - canvasBounds.left,
        top: bounds.top - canvasBounds.top,
        width: bounds.width,
        height: bounds.height,
      };
    };

    const initOrbiters = () => {
      orbiters = assignHeroOrbits(logosRef.current.length).map(({ index, ring, angle }) => ({
        angle,
        speed: (ring % 2 === 0 ? 1 : -1) * (0.000025 + ring * 0.0000025),
        ringIdx: ring,
        dotIdx: index,
        x: 0,
        y: 0,
        depth: 0,
        radius: 0,
        hover: 0,
      }));
      badges.clear();
    };

    const resize = () => {
      const nextWidth = canvas.offsetWidth;
      const nextHeight = canvas.offsetHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const base = nextWidth < 640
        ? Math.min(380, Math.max(320, nextWidth * 0.92))
        : Math.min(nextWidth * 0.45, nextHeight * 0.52, 570);
      rings = [0.39, 0.6, 0.81, 1].map(scale => base * scale);
      width = nextWidth;
      height = nextHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      measureCopy();
    };

    const project = (angle: number, ringIdx: number, time: number) => {
      const radius = rings[ringIdx] ?? rings[0] ?? 0;
      const tilt = RING_TILT[ringIdx] ?? 0;
      const squash = RING_SQUASH[ringIdx] ?? 0.64;
      const localX = Math.cos(angle) * radius;
      const localY = Math.sin(angle) * radius * squash;
      const parallax = reducedMotion.matches ? 0 : (ringIdx + 1) * 2.2;
      const breathe = reducedMotion.matches ? 0 : Math.sin(time * 0.00045 + ringIdx * 1.4) * 2.5;
      return {
        x: width / 2 + localX * Math.cos(tilt) - localY * Math.sin(tilt) + mouse.xSmooth * parallax,
        y: height * 0.435 + localX * Math.sin(tilt) + localY * Math.cos(tilt) + mouse.ySmooth * parallax + breathe,
      };
    };

    const drawRing = (radius: number, ringIdx: number, time: number) => {
      const tilt = RING_TILT[ringIdx] ?? 0;
      const squash = RING_SQUASH[ringIdx] ?? 0.64;
      const centerX = width / 2 + mouse.xSmooth * (ringIdx + 1) * 2.2;
      const centerY = height * 0.435 + mouse.ySmooth * (ringIdx + 1) * 2.2;
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(tilt);
      ctx.scale(1, squash);

      // Diffuse atmospheric track, hairline edge, then a moving light arc.
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.strokeStyle = palette.edge;
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 7;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.strokeStyle = palette.edge;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 0.85;
      ctx.stroke();

      const sweep = (reducedMotion.matches ? 0 : time * 0.000035 * (ringIdx % 2 === 0 ? 1 : -1)) + ringIdx * 1.61;
      ctx.beginPath();
      ctx.arc(0, 0, radius, sweep, sweep + 0.48);
      ctx.strokeStyle = palette.ink;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = palette.highlight;
      ctx.shadowBlur = 7;
      ctx.stroke();
      ctx.restore();
    };

    const drawAmbient = (time: number) => {
      const cx = width / 2;
      const cy = height * 0.435;
      const outer = rings[3] ?? 490;
      const halo = ctx.createRadialGradient(cx, cy, outer * 0.08, cx, cy, outer * 1.12);
      halo.addColorStop(0, palette.halo);
      halo.addColorStop(0.48, palette.halo);
      halo.addColorStop(1, "transparent");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);

      // Small deterministic points of light add depth without visual noise.
      for (let index = 0; index < 20; index++) {
        const ringIdx = index % 4;
        const angle = index * 2.399 + (reducedMotion.matches ? 0 : time * 0.000008 * (index % 2 ? 1 : -1));
        const point = project(angle, ringIdx, time);
        const shimmer = reducedMotion.matches ? 0.45 : 0.3 + Math.sin(time * 0.0012 + index) * 0.18;
        ctx.beginPath();
        ctx.arc(point.x, point.y, index % 5 === 0 ? 1.6 : 0.85, 0, Math.PI * 2);
        ctx.fillStyle = palette.ink;
        ctx.globalAlpha = Math.max(0.08, shimmer);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const fadeContent = () => {
      if (!copyRect.width || !copyRect.height) return;
      const cx = copyRect.left + copyRect.width / 2;
      const cy = copyRect.top + copyRect.height / 2;
      const radius = copyRect.width * 0.58;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, Math.max(0.48, copyRect.height / copyRect.width * 0.82));
      ctx.globalCompositeOperation = "destination-out";
      const mask = ctx.createRadialGradient(0, 0, radius * 0.28, 0, 0, radius);
      mask.addColorStop(0, palette.ink);
      mask.addColorStop(0.64, palette.ink);
      mask.addColorStop(1, "transparent");
      ctx.fillStyle = mask;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const contentClearance = (x: number, y: number) => {
      if (!copyRect.width || !copyRect.height) return 1;
      const padding = width < 640 ? 2 : 10;
      const dx = Math.max(copyRect.left - padding - x, 0, x - (copyRect.left + copyRect.width) - padding);
      const dy = Math.max(copyRect.top - padding - y, 0, y - (copyRect.top + copyRect.height) - padding);
      return Math.max(0.035, Math.min(1, Math.hypot(dx, dy) / (width < 640 ? 42 : 64)));
    };

    const draw = (time: number) => {
      const delta = Math.min(40, time - previousTime);
      previousTime = time;
      if (!sectionVisible || document.hidden) {
        animationId = requestAnimationFrame(draw);
        return;
      }
      if (orbiters.length !== logosRef.current.length) initOrbiters();
      if (!width || !height) resize();

      mouse.xSmooth += (mouse.targetX - mouse.xSmooth) * 0.045;
      mouse.ySmooth += (mouse.targetY - mouse.ySmooth) * 0.045;
      ctx.clearRect(0, 0, width, height);
      drawAmbient(time);
      rings.forEach((radius, ringIdx) => drawRing(radius, ringIdx, time));

      const logoMap = new Map<number, HTMLImageElement>();
      logosRef.current.forEach(({ img, dotIdx }) => logoMap.set(dotIdx, img));

      orbiters.forEach(orbiter => {
        if (!reducedMotion.matches) orbiter.angle += orbiter.speed * delta;
        const point = project(orbiter.angle, orbiter.ringIdx, time);
        orbiter.x = point.x;
        orbiter.y = point.y;
        orbiter.depth = (Math.sin(orbiter.angle) + 1) / 2;
        const distance = Math.hypot(mouse.x - orbiter.x, mouse.y - orbiter.y);
        const targetHover = mouse.inside && !reducedMotion.matches ? Math.max(0, 1 - distance / 105) : 0;
        orbiter.hover += (targetHover - orbiter.hover) * 0.12;
        const baseRadius = width < 640 ? 12.5 : 17.5;
        orbiter.radius = baseRadius * (0.74 + orbiter.depth * 0.4) * (1 + orbiter.hover * 0.16);
      });

      // Back objects render first; nearer logos are larger, brighter and sharper.
      const ordered = [...orbiters].sort((a, b) => a.depth - b.depth);
      ordered.forEach(orbiter => {
        const img = logoMap.get(orbiter.dotIdx);
        if (!img) return;
        const signature = `${img.currentSrc || img.src}:${img.complete ? img.naturalWidth : "loading"}`;
        let cached = badges.get(orbiter.dotIdx);
        if (!cached || cached.signature !== signature) {
          cached = { signature, canvas: badgeSprite(img, palette) };
          badges.set(orbiter.dotIdx, cached);
        }
        const edgeFade = Math.max(0, Math.min(1, Math.min(orbiter.x, width - orbiter.x) / 45));
        const alpha = (0.4 + orbiter.depth * 0.6) * edgeFade * contentClearance(orbiter.x, orbiter.y);
        const size = orbiter.radius * (SPRITE_SIZE / SPRITE_RADIUS);
        ctx.save();
        ctx.globalAlpha = Math.min(1, alpha + orbiter.hover * 0.2);
        ctx.drawImage(cached.canvas, orbiter.x - size / 2, orbiter.y - size / 2, size, size);
        ctx.restore();
      });

      fadeContent();
      animationId = requestAnimationFrame(draw);
    };

    const onMove = (event: MouseEvent) => {
      const bounds = canvas.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      mouse.x = x;
      mouse.y = y;
      mouse.inside = x >= 0 && x <= width && y >= 0 && y <= height;
      mouse.targetX = mouse.inside ? (x / Math.max(1, width) - 0.5) * 2 : 0;
      mouse.targetY = mouse.inside ? (y / Math.max(1, height) - 0.5) * 2 : 0;
    };
    const onLeave = () => {
      mouse.inside = false;
      mouse.targetX = 0;
      mouse.targetY = 0;
    };

    const copy = canvas.parentElement?.querySelector<HTMLElement>(".hero-copy");
    const copyObserver = copy ? new ResizeObserver(measureCopy) : null;
    if (copy && copyObserver) copyObserver.observe(copy);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      sectionVisible = entry?.isIntersecting ?? true;
    });
    visibilityObserver.observe(canvas);
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMove);
    document.addEventListener("mouseleave", onLeave);
    void document.fonts.ready.then(measureCopy);

    resize();
    animationId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animationId);
      copyObserver?.disconnect();
      visibilityObserver.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-orbit-canvas" aria-hidden="true" />;
}
