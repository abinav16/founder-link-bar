import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Globe2, Loader2, Smartphone } from "lucide-react";
import { StoreMark } from "@/components/AppBits";
import { StartupFavicon } from "@/components/StartupFavicon";
import { getAppDetails } from "@/lib/app-details.functions";
import { STORE_NAME, isAppOnly, parseAppLink, storeNames, type AppLink, type Store } from "@/lib/app-links";

/** Everything typed for a website, or for an app. Each choice keeps its own. */
export interface KindDetails { name: string; url: string; desc: string; category: string; quote: string; apple: string; google: string; icon: string }
/** What Apply knows about the app: both store links as typed, the icon we found, and what was typed under the other choice. */
export interface AppDraft { only: boolean; apple: string; google: string; icon: string; other?: KindDetails }

const text = (v: unknown) => (typeof v === "string" ? v : "");
const kindDetails = (saved: unknown): KindDetails => {
  const s = (saved && typeof saved === "object" ? saved : {}) as Partial<KindDetails>;
  return { name: text(s.name), url: text(s.url), desc: text(s.desc), category: text(s.category), quote: text(s.quote), apple: text(s.apple), google: text(s.google), icon: text(s.icon) };
};

/** Restores a saved draft. A store link given as the website starts in app mode. */
export function appDraft(saved: unknown, url: string): AppDraft {
  const s = (saved && typeof saved === "object" ? saved : {}) as Partial<AppDraft>;
  const link = parseAppLink(url);
  return {
    only: link !== null || (s.only === true && !url),
    apple: text(s.apple) || (link?.store === "apple" ? link.url : ""),
    google: text(s.google) || (link?.store === "google" ? link.url : ""),
    icon: text(s.icon),
    ...(s.other ? { other: kindDetails(s.other) } : {}),
  };
}

/** Puts away what was typed for one choice and brings back what was typed for the other. */
export function switchKind(app: AppDraft, only: boolean, typed: Pick<KindDetails, "name" | "url" | "desc" | "category" | "quote">): { app: AppDraft; details: KindDetails } {
  const details = kindDetails(app.other);
  const next: AppDraft = { only, apple: details.apple, google: details.google, icon: details.icon, other: { ...typed, apple: app.apple, google: app.google, icon: app.icon } };
  return { app: next, details: { ...details, url: appWebsite(next, details.url) } };
}

export const draftLinks = (app: AppDraft): AppLink[] => [parseAppLink(app.apple), parseAppLink(app.google)].filter((l): l is AppLink => l !== null);

/** Website or app only. Picked first, because it decides which links we ask for. */
export function SiteOrApp({ only, onChange }: { only: boolean; onChange: (only: boolean) => void }) {
  return (
    <div className="ap-kind" role="radiogroup" aria-label="What are you listing?">
      {([[false, Globe2, "I have a website"], [true, Smartphone, "I only have an app"]] as const).map(([value, Icon, label]) => (
        <button key={label} type="button" role="radio" aria-checked={only === value} onClick={() => onChange(value)}><Icon aria-hidden="true" />{label}</button>
      ))}
    </div>
  );
}

export function StoreFields({ app, name, onName, onChange, onFound }: { app: AppDraft; name: string; onName: (name: string) => void; onChange: (a: AppDraft) => void; onFound: (d: { name: string; icon: string }) => void }) {
  const links = draftLinks(app);
  const typed = links[0]?.url ?? "";
  // Half a Google Play link already looks like one, so wait until the typing stops.
  const [first, setFirst] = useState(typed);
  useEffect(() => {
    const timer = window.setTimeout(() => setFirst(typed), 450);
    return () => window.clearTimeout(timer);
  }, [typed]);
  const { data: found, isFetching, isFetched, refetch } = useQuery({
    queryKey: ["app-details", first], queryFn: () => getAppDetails({ data: { link: first } }),
    enabled: !!first, staleTime: Infinity, retry: 2, retryDelay: (n) => 800 * (n + 1),
  });
  const told = useRef("");
  useEffect(() => {
    if (!found || told.current === first) return;
    told.current = first;
    onFound(found);
  }, [found, first, onFound]);

  // A finished link is tidied up, and moves to the other box when it belongs there.
  const settle = (box: Store, value: string) => {
    const link = parseAppLink(value);
    if (link) onChange({ ...app, [box]: "", [link.store]: link.url });
    return link !== null;
  };

  return (
    <div className={`ap-stores ${app.only ? "is-first" : ""}`}>
      {(["apple", "google"] as const).map((store) => {
        const value = app[store], link = parseAppLink(value), wrong = value.trim() !== "" && !link;
        return (
          <div className="ap-field" key={store}>
            <div className="ap-label"><label htmlFor={`ap-${store}`}>{STORE_NAME[store]}</label>{!app.only && <span>Optional</span>}</div>
            <div className="ap-store-input">
              <StoreMark store={store} />
              <input id={`ap-${store}`} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={400} value={value} placeholder="Paste your link"
                aria-invalid={wrong} aria-describedby={wrong ? `ap-${store}-wrong` : undefined}
                onChange={(e) => onChange({ ...app, [store]: e.target.value })} onBlur={() => settle(store, value)}
                onPaste={(e) => { if (settle(store, e.clipboardData.getData("text"))) e.preventDefault(); }} />
              {link && <Check aria-hidden="true" />}
            </div>
            {wrong && <p id={`ap-${store}-wrong`}>Paste the link to your app’s page on {store === "apple" ? "the App Store" : "Google Play"}.</p>}
          </div>
        );
      })}
      {first && (found || isFetching) && (
        <div className="ap-found" role="status">
          {found ? <StartupFavicon url={first} name={found.name} logoUrl={found.icon} size={52} alt="" /> : <Loader2 className="animate-spin" aria-hidden="true" />}
          <span><strong>{found ? found.name : "Finding your app…"}</strong>{found && <small>On {storeNames(links)}</small>}</span>
          {found && name.trim() !== "" && name !== found.name.slice(0, 60) && <button type="button" onClick={() => onName(found.name.slice(0, 60))}>Use this name</button>}
        </div>
      )}
      {first && !found && !isFetching && isFetched && (
        <div className="ap-found is-missing" role="status">
          <span><strong>We couldn’t load your app’s name and icon</strong><small>Check the link, or type the name below and carry on.</small></span>
          <button type="button" onClick={() => void refetch()}>Try again</button>
        </div>
      )}
      {app.only && <p className="ap-store-note">Either one is enough. We fill in the name and icon for you.</p>}
    </div>
  );
}

/** The website field's value for an app without a website: its first store link. */
export const appWebsite = (app: AppDraft, url: string) => (app.only ? draftLinks(app)[0]?.url ?? "" : isAppOnly(url) ? "" : url);
