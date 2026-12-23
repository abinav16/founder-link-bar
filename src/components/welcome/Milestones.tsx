import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { StartupFavicon } from "@/components/StartupFavicon";
import { getNetworkDashboard, type StartupCard } from "@/lib/network-dashboard.functions";
import { pickMilestoneHighlights, type MilestoneHighlight } from "@/lib/network-milestones";

const GOALS = [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 5000000];
const short = (n: number) => (n >= 1e6 ? `${n / 1e6}M` : `${n / 1000}K`);

/** Real milestones from the network page, for visitors deciding whether to join. */
export function Milestones() {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) { setNear(true); seen.disconnect(); } }, { rootMargin: "900px" });
    if (ref.current) seen.observe(ref.current);
    return () => seen.disconnect();
  }, []);
  const { data, isError } = useQuery({ queryKey: ["city-preview"], queryFn: () => getNetworkDashboard({}), staleTime: 300_000, enabled: near });
  if (isError || (data && !data.stats.totalClicks)) return null;

  const others = (data?.recentStartups ?? []).filter((s) => !/\/\/(www\.)?startupbar\.co/i.test(s.website_url));
  const picks = pickMilestoneHighlights(data?.milestones ?? [], others);

  return (
    <section className="wl-section" ref={ref} aria-busy={!data}>
      <div className="wl-title is-row">
        <h2>Founders are already<br />getting there.</h2>
        <Link to="/network" className="wl-btn is-soft">See all milestones <ArrowRight /></Link>
      </div>
      <div className="wl-miles">
        {data ? <Total clicks={data.stats.totalClicks} total={data.stats.totalStartups} startups={others} /> : <div className="wl-miles-total" />}
        {(!data || picks.length > 0) && (
          <div className="wl-miles-list"><ul aria-label="Founder milestones from the last 7 days, newest first" tabIndex={0}>
            {data
              ? picks.map((m) => <Milestone key={m.key} milestone={m} />)
              : Array.from({ length: 6 }, (_, i) => <li key={i}><div className="wl-mile" /></li>)}
          </ul></div>
        )}
      </div>
    </section>
  );
}

function Total({ clicks, total, startups }: { clicks: number; total: number; startups: StartupCard[] }) {
  const next = GOALS.findIndex((g) => g > clicks);
  const at = next < 0 ? GOALS.length : next;
  const steps = GOALS.slice(Math.max(0, at - 3), at + 1);
  const from = GOALS[at - 1] ?? 0;
  const goal = GOALS[at];
  const part = goal ? (clicks - from) / (goal - from) : 1;
  const faces = [...new Map(startups.filter((s) => s.founder_avatar_url).map((s) => [s.founder_avatar_url, s])).values()].slice(0, 6);
  return (
    <div className="wl-miles-total">
      <p className="wl-miles-count"><strong>{clicks.toLocaleString("en-US")}</strong>clicks founders have sent each other</p>
      <ol aria-label="Network click milestones">
        {steps.map((step, i) => {
          const done = step <= clicks;
          const fill = done ? 1 : step === goal ? part : 0;
          return (
            <li key={step} className={done ? "is-done" : undefined}>
              {i > 0 && <span aria-hidden="true"><i style={{ width: `${fill * 100}%` }} /></span>}
              <b aria-hidden="true">{done && <Check />}</b>
              <small>{short(step)}<span className="sr-only">{done ? " reached" : " next"}</span></small>
            </li>
          );
        })}
      </ol>
      <div className="wl-miles-faces">
        <div aria-hidden="true">{faces.map((s) => <Face key={s.id} startup={s} />)}</div>
        <p>{total} startups in the network today</p>
      </div>
    </div>
  );
}

function Milestone({ milestone: m }: { milestone: MilestoneHighlight<StartupCard> }) {
  const s = m.startup;
  const row = s.supporter ? "wl-mile nw-row-supporter" : "wl-mile";
  const body = (
    <>
      <span className="wl-mile-logo"><StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={26} /></span>
      <span className="wl-mile-name"><strong>{s.name}{s.supporter && <> <span className="nw-supporter-tag">Supporter</span></>}</strong>{s.founder_name && <small><Face startup={s} />{s.founder_name}</small>}</span>
      <span className="wl-mile-figure"><strong>{m.text}</strong><small>{m.when}</small></span>
    </>
  );
  return (
    <li>
      {s.slug
        ? <Link to="/startup/$slug" params={{ slug: s.slug }} className={row}>{body}</Link>
        : <div className={row}>{body}</div>}
    </li>
  );
}

function Face({ startup }: { startup: StartupCard }) {
  const [broken, setBroken] = useState(false);
  if (broken || !startup.founder_avatar_url) return null;
  return <img className="wl-face" src={startup.founder_avatar_url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}
