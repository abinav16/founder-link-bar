import { useEffect, useState } from "react";
import { getAdminAttempts } from "@/lib/admin-auth.functions";
import type { AdminAttempt } from "@/lib/admin-attempts.server";
import { outsideTamilNadu, placeLabel } from "@/lib/visitor-place";

/** Everyone who tried to open this page and was turned away. */
export function AdminAttemptsPanel() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<AdminAttempt[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    getAdminAttempts().then((r) => (r ? setRows(r) : setFailed(true)), () => setFailed(true));
  }, []);
  const outside = rows?.filter(outsideTamilNadu).length ?? 0;
  const summary = failed ? "Couldn't load the log"
    : !rows ? "Loading…"
    : rows.length === 0 ? "Nobody has been blocked yet"
    : `${rows.length}${rows.length === 100 ? " latest" : ""} blocked, ${outside} from outside Tamil Nadu`;
  return (
    <section className="mb-8 rounded-2xl border border-black/8 bg-white">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-black">Admin page attempts</h2>
          <p className="text-xs text-black/60">{summary}</p>
        </div>
        <span className="text-xs text-black/60">{open ? "Hide" : "Show"}</span>
      </button>
      {open && rows && rows.length > 0 && (
        <ul className="max-h-[480px] divide-y divide-black/5 overflow-y-auto border-t border-black/8">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-semibold text-black">
                  {placeLabel(r)}
                  {outsideTamilNadu(r) && <span className="ml-2 inline-block rounded-full bg-black px-2 py-0.5 text-[11px] font-medium text-white">Outside Tamil Nadu</span>}
                </p>
                <p className="mt-0.5 break-words text-[13px] text-black/60">
                  {r.email ?? "Not signed in"} · {[r.browser, r.os].filter((x) => x && x !== "unknown").join(" on ") || "Unknown device"}
                </p>
              </div>
              <p className="text-[13px] text-black/60">
                {new Date(r.last_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                {r.tries > 1 && ` · ${r.tries} tries`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
