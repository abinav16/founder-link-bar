import { useState } from "react";
import { toast } from "sonner";
import { StoreMark } from "@/components/AppBits";
import { supabase } from "@/integrations/supabase/client";
import { STORE_NAME, parseAppLink, type AppLinks, type Store } from "@/lib/app-links";

const COLUMN = { apple: "app_store_url", google: "play_store_url" } as const;

/** App Store and Google Play links on a listing. They go live as soon as they are saved. */
export function AppLinksCell({ startup, onSaved }: { startup: AppLinks & { id: string; website_url: string }; onSaved: (patch: AppLinks) => void }) {
  const [draft, setDraft] = useState<Record<Store, string>>({ apple: startup.app_store_url ?? "", google: startup.play_store_url ?? "" });
  const [saving, setSaving] = useState(false);
  // An app without a website is listed under one of its store links, so that one stays.
  const own = parseAppLink(startup.website_url)?.store;
  const changed = (["apple", "google"] as const).some((s) => draft[s].trim() !== (startup[COLUMN[s]] ?? ""));

  async function save() {
    const patch: AppLinks = {};
    for (const store of ["apple", "google"] as const) {
      const value = draft[store].trim(), link = parseAppLink(value);
      if (value && link?.store !== store) { toast.error(`Check your ${STORE_NAME[store]} link. It should open your app’s page.`); return; }
      patch[COLUMN[store]] = link?.url ?? null;
    }
    setSaving(true);
    const { error } = await supabase.from("startups").update(patch).eq("id", startup.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setDraft({ apple: patch.app_store_url ?? "", google: patch.play_store_url ?? "" });
    toast.success("App links saved");
    onSaved(patch);
  }

  return (
    <section className="acx-cell">
      <div className="acx-cell-head"><div><h3>Your app</h3><p>Have a phone app? On a phone, the bar opens its store page.</p></div></div>
      {(["apple", "google"] as const).map((store) => (
        <label className="acx-field" key={store}>
          <span>{STORE_NAME[store]}{own === store && <small>Can't be changed</small>}</span>
          <span className="ap-store-input"><StoreMark store={store} />
            <input inputMode="url" autoCapitalize="none" spellCheck={false} maxLength={400} disabled={own === store} value={draft[store]} placeholder="Paste your store link" onChange={(e) => setDraft({ ...draft, [store]: e.target.value })} />
          </span>
        </label>
      ))}
      <div className="acx-row acx-end"><button type="button" onClick={save} disabled={saving || !changed} className="dbx-solid">{saving ? "Saving…" : "Save links"}</button></div>
    </section>
  );
}
