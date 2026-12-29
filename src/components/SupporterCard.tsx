import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AppPhone } from "@/components/AppBits";
import { StartupFavicon } from "@/components/StartupFavicon";
import { isAppOnly } from "@/lib/app-links";
import { getCardSupporters, type CardSupporter } from "@/lib/supporter-card.functions";

const MAX_TRIES = 4;

/** A picture of their site. The logo stands in until it arrives, or for good if it never does. */
function SiteShot({ s }: { s: CardSupporter }) {
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);
  // mShots answers with a small placeholder until it has taken the picture.
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => { setWaiting(false); setAttempt((n) => n + 1); }, 2500);
    return () => clearTimeout(timer);
  }, [waiting]);
  return (
    <span className="spc-shot" aria-hidden="true">
      <StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={72} alt="" className="rounded-[18px]" />
      {attempt < MAX_TRIES && (
        <img src={`https://s.wordpress.com/mshots/v1/${encodeURIComponent(s.website_url)}?w=960&h=720&t=${attempt}`} alt="" loading="lazy" referrerPolicy="no-referrer" data-ready={ready}
          onLoad={(e) => { if (e.currentTarget.naturalWidth >= 900) setReady(true); else setWaiting(true); }} onError={() => setAttempt(MAX_TRIES)} />
      )}
    </span>
  );
}

/** One Supporter at the end of a blog article, a different one each visit. Shows nothing when there are none. */
export function SupporterCard() {
  const { data = [] } = useQuery({ queryKey: ["card-supporters"], queryFn: () => getCardSupporters(), staleTime: 300_000 });
  const [turn, setTurn] = useState<number | null>(null);
  useEffect(() => setTurn(Math.random()), []);
  const s = turn === null || !data.length ? null : data[Math.floor(turn * data.length)];
  const id = s?.id;
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!id || !ref.current) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      fetch("/api/public/track/card", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }), keepalive: true }).catch(() => {});
    }, { threshold: 0.5 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [id]);

  if (!s) return null;
  return (
    <a ref={ref} href={`/api/public/widget/click?id=${s.id}&source=card`} target="_blank" rel="noopener sponsored" className="spc">
      <span className="spc-text">
        <small>StartupBar Supporter</small>
        <span className="spc-name"><StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={44} alt="" className="rounded-[12px]" /><strong>{s.name}</strong></span>
        <span className="spc-line">{s.description}</span>
        <span className="spc-go">{isAppOnly(s.website_url) ? "Get the app" : "Visit site"} <ArrowUpRight aria-hidden="true" /></span>
      </span>
      {isAppOnly(s.website_url) ? <AppPhone name={s.name} url={s.website_url} logoUrl={s.logo_url} /> : <SiteShot s={s} />}
    </a>
  );
}
