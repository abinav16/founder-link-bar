import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { StartupFavicon } from "@/components/StartupFavicon";

export interface WelcomeStartup {
  id: string;
  slug: string | null;
  name: string;
  description: string;
  website_url: string;
  logo_url: string | null;
}

interface Ring { rx: number; ry: number; cx: number; cy: number; count: number; dir: 1 | -1; seconds: number; half: number | null }
interface Slot { key: string; ring: number; slot: number }

/**
 * Rings that sit around the headline, or ("dial") arcs rising from the bottom edge.
 * Arc logos wrap around just outside the visible part, so nothing is drawn off screen.
 */
function layoutRings(variant: "rings" | "dial", w: number, h: number): Ring[] {
  if (variant === "rings") {
    const rx = Math.min(640, Math.max(480, w * 0.4));
    const ry = Math.max(rx * 0.6, h * 0.44);
    return [{ s: 1, count: 12 }, { s: 1.32, count: 15 }, { s: 1.66, count: 18 }].map(({ s, count }, i) => ({
      rx: rx * s, ry: ry * s, cx: w / 2, cy: h / 2, count, dir: i % 2 ? -1 : 1, seconds: 150 + i * 40, half: null,
    }));
  }
  const phone = w < 700;
  const outer = w * (phone ? 0.78 : 0.66);
  const gap = phone ? 78 : 118;
  return [outer, outer - gap].map((r, i) => {
    const half = Math.asin(Math.min(1, (w / 2 + 70) / r));
    return { rx: r, ry: r, cx: w / 2, cy: outer + (phone ? 34 : 48), count: Math.max(4, Math.round((2 * half * r) / (phone ? 84 : 132))), dir: i ? -1 : 1, seconds: phone ? 46 : 80, half };
  });
}

function place(ring: Ring, slot: number, time: number) {
  const turn = slot / ring.count + (time / ring.seconds) * ring.dir;
  const angle = ring.half === null
    ? turn * Math.PI * 2
    : -Math.PI / 2 + (((turn % 1) + 1) % 1 * 2 - 1) * ring.half;
  return { x: ring.cx + Math.cos(angle) * ring.rx, y: ring.cy + Math.sin(angle) * ring.ry };
}

/** Real member startups circling the page. Hover slows the orbit, a click opens the startup. */
export function LogoOrbit({ startups, variant }: { startups: WelcomeStartup[]; variant: "rings" | "dial" }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const items = useRef(new Map<string, HTMLElement>());
  const hovering = useRef(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setSize({ w: box.clientWidth, h: box.clientHeight }));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const rings = useMemo(() => (size.w ? layoutRings(variant, size.w, size.h) : []), [variant, size]);
  const slots = useMemo<Slot[]>(
    () => rings.flatMap((ring, r) => Array.from({ length: ring.count }, (_, s) => ({ key: `${r}-${s}`, ring: r, slot: s }))),
    [rings],
  );
  // Which startup sits in each place. A place that drifts out of view picks up the
  // next startup in line, so every member gets a turn however large the network is.
  const [seats, setSeats] = useState<Record<string, number>>({});
  const queue = useRef(0);
  useEffect(() => {
    setSeats(Object.fromEntries(slots.map((item, i) => [item.key, i])));
    queue.current = slots.length;
  }, [slots, startups.length]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || !slots.length || !startups.length) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shown = new Map<string, boolean>();
    let raf = 0, last = performance.now(), time = 0, speed = 1, visible = true, nextSpotlight = last + 2200;

    const draw = () => {
      for (const item of slots) {
        const el = items.current.get(item.key);
        const ring = rings[item.ring];
        if (!el || !ring) continue;
        const { x, y } = place(ring, item.slot, time);
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
        const inside = x > -50 && x < size.w + 50 && y > -50 && y < size.h + 50;
        if (shown.get(item.key) && !inside && startups.length > slots.length) {
          const next = queue.current++;
          setSeats((prev) => ({ ...prev, [item.key]: next }));
        }
        shown.set(item.key, inside);
        const side = y < size.h / 2 && variant === "rings" ? "above" : "below";
        if (el.dataset.side !== side) el.dataset.side = side;
      }
    };
    // Every few seconds one logo introduces itself.
    const spotlight = () => {
      const inView = slots.filter((item) => {
        const { x, y } = place(rings[item.ring]!, item.slot, time);
        return x > 90 && x < size.w - 90 && y > (variant === "rings" ? 120 : 70) && y < size.h - 80;
      });
      setActive(inView[Math.floor(Math.random() * inView.length)]?.key ?? null);
    };
    const tick = (now: number) => {
      const delta = Math.min(50, now - last) / 1000;
      last = now;
      if (visible && !document.hidden) {
        speed += ((hovering.current ? 0 : 1) - speed) * 0.08;
        time += delta * speed;
        draw();
        if (now > nextSpotlight && !hovering.current) { spotlight(); nextSpotlight = now + 3600; }
      }
      raf = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? true; });
    observer.observe(box);
    draw();
    if (!still) raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); };
  }, [slots, rings, size, variant, startups.length]);

  return (
    <div ref={boxRef} className={`wl-orbit is-${variant}`} aria-hidden="true">
      <svg width={size.w} height={size.h}>
        {[...rings].sort((a, b) => b.rx - a.rx).map((ring, i) => (
          <g key={i}>
            <ellipse className={`wl-disc wl-disc-${i}`} cx={ring.cx} cy={ring.cy} rx={ring.rx} ry={ring.ry} />
            <ellipse className="wl-comet" cx={ring.cx} cy={ring.cy} rx={ring.rx} ry={ring.ry} pathLength={100} style={{ animationDuration: `${ring.seconds / 5}s`, animationDirection: ring.dir === 1 ? "normal" : "reverse" }} />
          </g>
        ))}
      </svg>
      {startups.length > 0 && slots.map(({ key }, i) => {
        const startup = startups[(seats[key] ?? i) % startups.length]!;
        const tile = (
          <>
            <span className="wl-tile" style={{ animationDelay: `${200 + (i % 14) * 45}ms` }}>
              <StartupFavicon url={startup.website_url} name={startup.name} logoUrl={startup.logo_url} size={30} className="!bg-transparent" />
            </span>
            <span className="wl-name">{startup.name}</span>
          </>
        );
        const props = {
          ref: (el: HTMLElement | null) => { if (el) items.current.set(key, el); else items.current.delete(key); },
          className: "wl-body",
          tabIndex: -1,
          "data-on": active === key,
          onMouseEnter: () => { hovering.current = true; setActive(key); },
          onMouseLeave: () => { hovering.current = false; setActive(null); },
        };
        return startup.slug
          ? <Link key={key} to="/startup/$slug" params={{ slug: startup.slug }} {...props}>{tile}</Link>
          : <a key={key} href={startup.website_url} target="_blank" rel="noopener noreferrer" {...props}>{tile}</a>;
      })}
    </div>
  );
}
