import { siteInstallKey } from "@/lib/application-install-id";

export const APPLY_DRAFT_KEY = "startupbar:apply-draft";

/** A new address typed on the homepage is a new application, so an older draft for another site steps aside. */
export function startApplicationFor(url: string) {
  for (const read of [() => localStorage, () => sessionStorage]) {
    try {
      const store = read();
      const draft = JSON.parse(store.getItem(APPLY_DRAFT_KEY) ?? "null") as { url?: string } | null;
      if (draft && siteInstallKey(draft.url ?? "") !== siteInstallKey(url)) store.removeItem(APPLY_DRAFT_KEY);
    } catch { /* Storage is off, so there is no draft either. */ }
  }
}
