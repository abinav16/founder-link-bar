import { useEffect, useRef } from "react";
import { REMIND_HOURS, remindLabel } from "@/lib/remind-time";

const ROW = 44;

/** Scroll to choose: 1 to 23 hours, then 1 to 7 days. Arrow keys work too. */
export function TimeWheel({ value, onChange }: { value: number; onChange: (hours: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const index = REMIND_HOURS.indexOf(value);
  // Start on the default time.
  useEffect(() => { if (ref.current) ref.current.scrollTop = index * ROW; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const go = (i: number) => ref.current?.scrollTo({ top: Math.max(0, Math.min(REMIND_HOURS.length - 1, i)) * ROW, behavior: "smooth" });
  function onKeyDown(e: React.KeyboardEvent) {
    const to = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: REMIND_HOURS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  }

  return (
    <div className="apw-wheel">
      <div
        ref={ref} tabIndex={0} role="spinbutton" aria-label="Remind me in" aria-valuenow={index} aria-valuemin={0} aria-valuemax={REMIND_HOURS.length - 1} aria-valuetext={remindLabel(value)}
        onKeyDown={onKeyDown}
        onScroll={(e) => { const next = REMIND_HOURS[Math.round(e.currentTarget.scrollTop / ROW)]; if (next && next !== value) onChange(next); }}
      >
        {REMIND_HOURS.map((h, i) => <span key={h} aria-hidden="true" className={h === value ? "is-on" : undefined} onClick={() => go(i)}>{remindLabel(h)}</span>)}
      </div>
    </div>
  );
}
