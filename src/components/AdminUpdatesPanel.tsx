import { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Update = { id: string; title: string; detail: string; url: string | null; published_on: string };
const COLUMNS = "id, title, detail, url, published_on";
/** The connector shares this many, newest first. */
const SHARED = 4;
const FIELD = "w-full rounded-xl border border-black/12 bg-white px-4 text-sm text-black placeholder:text-black/45 focus:border-black focus:outline-none";

/** What's new, read live by the assistant connector. */
export function AdminUpdatesPanel() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Update[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [path, setPath] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data, error } = await supabase.from("product_updates").select(COLUMNS).order("published_on", { ascending: false }).order("created_at", { ascending: false }).limit(20);
    setFailed(!!error);
    if (!error) setRows(data);
  }
  useEffect(() => { void load(); }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const page = path.trim().replace(/^(https?:\/\/)?(www\.)?startupbar\.co(?=\/|$)/i, "").replace(/^\/*/, "/");
    const { error } = await supabase.from("product_updates").insert({ title: title.trim(), detail: detail.trim(), url: path.trim() ? `https://startupbar.co${page}` : null });
    setBusy(false);
    if (error) { toast.error("That didn't save. Try again."); return; }
    setTitle(""); setDetail(""); setPath("");
    toast.success("Live in the connector now.");
    void load();
  }
  async function remove(row: Update) {
    if (!window.confirm(`Remove "${row.title}"? The connector stops sharing it.`)) return;
    const { error } = await supabase.from("product_updates").delete().eq("id", row.id);
    if (error) { toast.error("That didn't delete. Try again."); return; }
    void load();
  }

  const summary = failed ? "Couldn't load this" : !rows ? "Loading…" : rows.length === 0 ? "Nothing shared yet" : `Latest: ${rows[0].title}`;
  return (
    <section className="mb-8 rounded-2xl border border-black/8 bg-white">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-black">What's new, for the AI connector</h2>
          <p className="text-xs text-black/60">{summary}</p>
        </div>
        <span className="text-xs text-black/60">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="border-t border-black/8">
          <form onSubmit={add} className="grid gap-3 p-5">
            <input className={`${FIELD} h-11`} aria-label="What's new" placeholder="What's new, in a few words" required minLength={3} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
            <textarea className={`${FIELD} min-h-20 py-3`} aria-label="What founders can do with it" placeholder="One sentence: what can founders do now?" required minLength={3} maxLength={240} value={detail} onChange={(e) => setDetail(e.target.value)} />
            <div className="flex flex-wrap gap-3">
              <input className={`${FIELD} h-11 min-w-0 flex-1 basis-48`} aria-label="Page on startupbar.co, optional" placeholder="Page, like /pricing (optional)" maxLength={170} value={path} onChange={(e) => setPath(e.target.value)} />
              <Button type="submit" className="h-11 rounded-full px-6" disabled={busy}>{busy ? <Loader2 className="animate-spin" aria-label="Saving" /> : "Share it"}</Button>
            </div>
            <p className="text-[13px] text-black/60">Live as soon as you share it. Founders hear the newest {SHARED} when they ask their assistant. Prices and offers update by themselves.</p>
          </form>
          {rows && rows.length > 0 && (
            <ul className="max-h-[420px] divide-y divide-black/5 overflow-y-auto border-t border-black/8">
              {rows.map((r, i) => (
                <li key={r.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-black">{r.title}</p>
                    <p className="mt-0.5 break-words text-[13px] text-black/60">{r.detail}</p>
                    <p className="mt-0.5 break-all text-[13px] text-black/60">{new Date(`${r.published_on}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}{r.url && ` · ${r.url.replace("https://", "")}`}{i >= SHARED && " · older, not shared"}</p>
                  </div>
                  <Button variant="ghost" size="icon" aria-label={`Remove ${r.title}`} onClick={() => remove(r)}><Trash2 /></Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
