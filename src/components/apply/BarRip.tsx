import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/** Choosing Supporter: the bar tears in two like paper, the halves drop away, and one line says what that means.
 *  Waits until the preview is on screen, so phone users who scroll to it still see it happen. */
export function BarRip({ bar, end }: { bar: ReactNode; end: "top" | "bottom" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const el = ref.current?.closest(".stage-view") ?? ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setPlay(true); observer.disconnect(); }
    }, { threshold: 0.45 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The phone is cropped by the stage, so the words go in the middle of the part people can see.
  const [crop, setCrop] = useState({ top: 0, bottom: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    const scene = el?.closest(".stage-scene");
    if (!el || !scene) return;
    const measure = () => {
      const r = el.getBoundingClientRect(), s = scene.getBoundingClientRect();
      if (!r.height) return;
      const pct = (px: number) => Math.round((Math.max(0, px) / r.height) * 1000) / 10;
      // Where it is cropped, the last 12% of the scene fades out as well.
      const fade = s.height * 0.12;
      setCrop({ top: s.top > r.top ? pct(s.top + fade - r.top) : 0, bottom: r.bottom > s.bottom ? pct(r.bottom - s.bottom + fade) : 0 });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scene);
    observer.observe(el);
    return () => observer.disconnect();
  }, [end]);

  return (
    <div ref={ref} className="rip" data-end={end} data-play={play} style={{ "--crop-top": `${crop.top}%`, "--crop-bottom": `${crop.bottom}%` } as CSSProperties}>
      <div className="rip-say">
        <p><strong>No bar.</strong><span>Just your site, exactly as you built it.</span></p>
      </div>
      <div className="rip-bar" aria-hidden="true">
        {(["left", "right"] as const).map((side) => (
          <div key={side} className={`rip-half is-${side}`}><i /><div>{bar}</div></div>
        ))}
        {Array.from({ length: 7 }, (_, i) => <b key={i} />)}
      </div>
    </div>
  );
}
