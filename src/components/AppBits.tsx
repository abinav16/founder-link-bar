import { Smartphone } from "lucide-react";
import { StartupFavicon } from "@/components/StartupFavicon";
import { STORE_NAME, storeLinks, type AppLinks, type Store } from "@/lib/app-links";

/** Marks a listing that is a phone app. */
export function AppTag({ large = false }: { large?: boolean }) {
  return <span className={`app-tag ${large ? "is-lg" : ""}`}><Smartphone aria-hidden="true" />App</span>;
}

export function StoreMark({ store }: { store: Store }) {
  return store === "apple" ? (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.05 12.54c-.03-2.6 2.12-3.85 2.22-3.91-1.21-1.77-3.09-2.01-3.76-2.04-1.6-.16-3.12.94-3.93.94-.81 0-2.06-.92-3.39-.89-1.74.03-3.35 1.01-4.25 2.57-1.81 3.14-.46 7.8 1.3 10.35.86 1.25 1.89 2.65 3.24 2.6 1.3-.05 1.79-.84 3.36-.84s2.01.84 3.39.81c1.4-.02 2.29-1.27 3.14-2.53.99-1.45 1.4-2.86 1.42-2.93-.03-.01-2.72-1.04-2.74-4.13ZM14.47 4.9c.72-.87 1.2-2.08 1.07-3.28-1.03.04-2.28.69-3.02 1.55-.66.77-1.24 2-1.09 3.18 1.15.09 2.33-.59 3.04-1.45Z" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.2 2.3 13.7 12l-9.5 9.7c-.4-.2-.7-.6-.7-1.2v-17c0-.6.3-1 .7-1.2Zm10.7 8.5L6.3 2.2l11 6.2-2.4 2.4Zm0 2.4 2.4 2.4-11 6.2 8.6-8.6Zm3.7-4.1 2.8 1.6c1 .6 1 2 0 2.6l-2.8 1.6-2.6-2.9 2.6-2.9Z" /></svg>
  );
}

type AppStartup = AppLinks & { id: string; name: string; website_url: string; logo_url?: string | null };

/** One button per store. The click is counted, then the store opens. */
export function StoreButtons({ s, source = "profile" }: { s: AppStartup; source?: string }) {
  return (
    <span className="app-stores">
      {storeLinks(s).map(({ store }) => (
        <a key={store} href={`/api/public/widget/click?id=${s.id}&source=${source}&store=${store}`} target="_blank" rel="noopener noreferrer">
          <StoreMark store={store} /><span><small>{store === "apple" ? "Download on the" : "Get it on"}</small>{STORE_NAME[store]}</span>
        </a>
      ))}
    </span>
  );
}

/** A phone with the app on its home screen, for apps that have no website to show. */
export function AppPhone({ name, url, logoUrl }: { name: string; url: string; logoUrl?: string | null }) {
  const icon = (size: number, className = "") => <StartupFavicon url={url} name={name} logoUrl={logoUrl} size={size} alt="" className={className} />;
  return (
    <span className="app-phone" aria-hidden="true">
      <span className="app-wash">{icon(64)}</span>
      <span className="app-screen">
        <i className="app-island" />
        <span className="app-icon">{icon(88)}</span>
        <strong>{name}</strong>
        <span className="app-dots"><i /><i /><i /><i /><i /><i /><i /><i /></span>
      </span>
    </span>
  );
}

/** Stands in for the live website on the page of an app that has none. */
export function AppShowcase({ s, description }: { s: AppStartup; description: string }) {
  return (
    <section className="app-show" aria-label={`Get ${s.name}`}>
      <div>
        <h3>Get {s.name} on your phone</h3>
        <p>{description}</p>
        <StoreButtons s={s} />
      </div>
      <AppPhone name={s.name} url={s.website_url} logoUrl={s.logo_url} />
    </section>
  );
}
