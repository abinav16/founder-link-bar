import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** Renders children at a fixed design width, scaled to the container. */
export function Scaled({ width, children }: { width: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ s: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setBox({ s: el.clientWidth / width, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden">
      <div
        style={{ width, height: box.s ? box.h / box.s : undefined, transform: `scale(${box.s})`, transformOrigin: "0 0", visibility: box.s ? "visible" : "hidden" }}
        className="overflow-hidden"
      >
        {children}
      </div>
    </div>
  );
}

/** The time, signal and battery row. Takes the colors of whatever screen it sits on. */
export function PhoneStatus() {
  return (
    <div className="phone-status" aria-hidden>
      <span>9:41</span>
      <span>
        <svg viewBox="0 0 18 12" width="18" height="12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" /><rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
        <svg viewBox="0 0 27 13" width="27" height="13" fill="none"><rect x=".5" y=".5" width="22" height="12" rx="3.8" stroke="currentColor" opacity=".4" /><rect x="2" y="2" width="19" height="9" rx="2.5" fill="currentColor" /><path d="M24 4.5v4c.8-.3 1.5-1.1 1.5-2s-.7-1.7-1.5-2Z" fill="currentColor" opacity=".5" /></svg>
      </span>
    </div>
  );
}

export function Laptop({ children }: { children: ReactNode }) {
  return (
    <div className="laptop">
      <div className="laptop-lid"><span className="laptop-notch" aria-hidden /><div className="laptop-screen">{children}</div></div>
      <div className="laptop-base" aria-hidden />
    </div>
  );
}

/** Screens are laid out at a real phone's 393px width, then scaled to the frame. */
export function Phone({ children }: { children: ReactNode }) {
  return (
    <div className="phone">
      <i className="phone-key is-action" /><i className="phone-key is-up" /><i className="phone-key is-down" /><i className="phone-key is-power" />
      <div className="phone-body"><div className="phone-screen">{children}<span className="phone-island" aria-hidden /></div></div>
    </div>
  );
}

export function PhoneSlide({ on, children }: { on: boolean; children: ReactNode }) {
  return <div className={`mk-slide ${on ? "is-on" : ""}`} aria-hidden={!on}><Scaled width={393}>{children}</Scaled></div>;
}

export function LaptopSlide({ on, width, children }: { on: boolean; width: number; children: ReactNode }) {
  return <div className={`mk-slide ${on ? "is-on" : ""}`} aria-hidden={!on}><Scaled width={width}>{children}</Scaled></div>;
}
