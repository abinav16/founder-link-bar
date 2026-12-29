import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LEAVE_REASONS, STOPPED_AT, signInLeavers, type Leaver, type SignInEvent } from "@/lib/sign-in-step";

const countryName = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code; } catch { return code; } };

/** Startups that filled in Apply, reached the sign in popup and left there. */
export function AdminSignInPanel() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Leaver[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    supabase.from("application_events")
      .select("event_type, startup_name, website_url, created_at, metadata")
      .gte("created_at", since)
      .or("metadata->>moment.like.auth_*,event_type.eq.submitted")
      .order("created_at", { ascending: false }).limit(1000)
      .then(({ data, error }) => { if (error) setFailed(true); else setRows(signInLeavers((data as SignInEvent[]).reverse())); });
  }, []);
  const answers = rows?.filter((r) => r.reason).length ?? 0;
  const summary = failed ? "Couldn't load this" : !rows ? "Loading…" : rows.length === 0 ? "Nobody in the last 30 days"
    : `${rows.length} in the last 30 days, ${answers} told us why`;
  return (
    <section className="mb-8 rounded-2xl border border-black/8 bg-white">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-black">Left at sign in</h2>
          <p className="text-xs text-black/60">{summary}</p>
        </div>
        <span className="text-xs text-black/60">{open ? "Hide" : "Show"}</span>
      </button>
      {open && rows && rows.length > 0 && (
        <ul className="max-h-[480px] divide-y divide-black/5 overflow-y-auto border-t border-black/8">
          {rows.map((r) => (
            <li key={r.site} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-3 text-sm">
              <div className="min-w-0">
                <p className="break-words font-semibold text-black">{r.name} <span className="font-normal text-black/60">{r.site}</span></p>
                <p className="mt-0.5 break-words text-[13px] text-black/60">
                  {[STOPPED_AT[r.stoppedAt], r.country && countryName(r.country), r.bar !== null ? `from the bar${r.bar && ` on ${r.bar}`}` : r.source && `from ${r.source}`].filter(Boolean).join(" · ")}
                </p>
                {r.reason && <p className="mt-1 text-[13px] font-medium text-black">“{LEAVE_REASONS[r.reason]}”{r.reminder && " · Asked for a reminder"}{r.offer && " · Would consider an offer"}</p>}
              </div>
              <p className="text-[13px] text-black/60">
                {new Date(r.last).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                {r.tries > 1 && ` · ${r.tries} tries`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
