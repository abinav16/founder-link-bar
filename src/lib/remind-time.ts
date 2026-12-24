/** What the reminder picker scrolls through: hours up to a day, then days. */
export const REMIND_HOURS: number[] = [...Array.from({ length: 23 }, (_, i) => i + 1), ...Array.from({ length: 7 }, (_, i) => (i + 1) * 24)];
export const DEFAULT_REMIND_HOURS = 3;

export function remindLabel(hours: number): string {
  const [n, unit] = hours < 24 ? [hours, "hour"] : [hours / 24, "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

/** "today at 6:40 pm", "tomorrow at 9:10 am" or "Sunday at 9:10 am", in the visitor's own time. */
export function remindWhen(hours: number, now = new Date()): string {
  const at = new Date(now.getTime() + hours * 3600_000);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(at) - midnight(now)) / 86400_000);
  const day = days === 0 ? "today" : days === 1 ? "tomorrow" : days < 7 ? at.toLocaleDateString("en-US", { weekday: "long" }) : at.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  return `${day} at ${at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase()}`;
}
