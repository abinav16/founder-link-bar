import { useEffect, useRef, useState } from "react";
import { MousePointer2, Pause, Play } from "lucide-react";
import { StartupLogo } from "@/components/apply/StartupLogo";
import { LiveBar, type BarStartup } from "./LiveBar";
import type { WelcomeStartup } from "./LogoOrbit";

const CHAPTERS = [
  { title: "Add one line", text: "Paste a single script on your site. The bar appears.", seconds: 5 },
  { title: "Show a founder", text: "Your visitors meet another startup, a new one every 30 seconds.", seconds: 5.5 },
  { title: "Get shown back", text: "Your startup takes its turn at the top of their sites.", seconds: 5.5 },
  { title: "Meet new visitors", text: "People click through to you. Every view and click is counted.", seconds: 6.5 },
];
const FALLBACK: BarStartup[] = [
  { name: "A founder’s app", description: "Built by someone like you", website_url: "" },
  { name: "Another startup", description: "Looking for its first visitors", website_url: "" },
  { name: "A new tool", description: "Fresh from the network", website_url: "" },
];

function Window({ className, title, children, bar }: { className: string; title: string; bar: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className={`wl-win mock-blend ${className}`}>
      <div className="wl-chrome"><i /><i /><i /><span>{title}</span></div>
      {bar}
      <div className="wl-win-page">{children ?? <><b /><span /><span /><div><i /><i /><i /></div></>}</div>
    </div>
  );
}

const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] ?? "";

/** A self-playing walkthrough built from live pieces, with real members in the bars. */
export function ExchangeDemo({ startups, siteHost }: { startups: WelcomeStartup[]; siteHost: string | null }) {
  const ref = useRef<HTMLElement>(null);
  const [chapter, setChapter] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(false);
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? false), { threshold: 0.35 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const running = playing && inView;
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setChapter((c) => (c + 1) % CHAPTERS.length), CHAPTERS[chapter]!.seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [running, chapter]);
  useEffect(() => {
    if (!running || chapter !== 1) return;
    const timer = window.setInterval(() => setTurn((t) => t + 1), 1500);
    return () => window.clearInterval(timer);
  }, [running, chapter]);

  const members = startups.length >= 4 ? startups.slice(0, 12) : FALLBACK;
  const guests = [0, 1, 2].map((i) => members[(i + 1) % members.length]!);
  const you: BarStartup = { name: siteHost ?? "Your startup", description: "What you’ve been building", website_url: siteHost ? `https://${siteHost}` : "" };

  return (
    <section id="how" ref={ref} className="wl-section" aria-label="How StartupBar works">
      <div className="wl-title">
        <h2>You show them.<br />They show you.</h2>
        <p>No ads to buy and nobody to email. Founders lend each other a little space, and everyone gets seen.</p>
      </div>
      <div className="wl-demo" data-chapter={chapter} data-running={running} aria-hidden="true">
        <svg className="wl-flow" viewBox="0 0 100 100" preserveAspectRatio="none">
          {[18, 50, 82].map((y) => <path key={y} d={`M66 ${y} C52 ${y} 54 50 40 50`} pathLength={100} />)}
        </svg>
        <Window className="wl-win-you" title={siteHost ?? "yourstartup.com"} bar={<div className="wl-win-bar"><LiveBar startup={members[turn % members.length]!} /></div>}>
          <div className="wl-you-head"><StartupLogo url={you.website_url} name={you.name} size={44} /><strong>{you.name}</strong></div>
          <span /><span /><div><i /><i /><i /></div>
        </Window>
        <div className="wl-code">
          <small>index.html</small>
          <code><span>{"<script async"}</span><span>{'  src="startupbar.co/widget/loader.js"'}</span><span>{'  data-startup-id="yours">'}</span><span>{"</script>"}</span></code>
        </div>
        {guests.map((guest, i) => (
          <Window key={i} className={`wl-win-guest wl-guest-${i} mock-blend-${[1, 0, 2][i]}`} title={host(guest.website_url) || guest.name} bar={<LiveBar startup={you} />}>
            <div className="wl-you-head"><StartupLogo url={guest.website_url} name={guest.name} size={26} /><strong>{guest.name}</strong></div>
            <span /><span />
          </Window>
        ))}
        <MousePointer2 className="wl-cursor" fill="currentColor" />
        <div className="wl-stats">
          <p>Your dashboard <small>Example</small></p>
          <div>{[26, 34, 30, 48, 44, 66, 100].map((h, i) => <i key={i} style={{ height: `${h}%`, transitionDelay: `${300 + i * 80}ms` }} />)}</div>
          <p><strong>Views and clicks,</strong> as they happen</p>
        </div>
      </div>
      <div className="wl-chapters">
        {CHAPTERS.map((item, i) => (
          <button key={item.title} type="button" aria-pressed={chapter === i} onClick={() => setChapter(i)}>
            <i><b key={`${chapter}-${running}`} style={chapter === i && running ? { animationDuration: `${item.seconds}s` } : undefined} data-state={chapter === i ? (running ? "run" : "full") : "idle"} /></i>
            <strong>{item.title}</strong>
            <span>{item.text}</span>
          </button>
        ))}
        <button type="button" className="wl-playpause" aria-label={playing ? "Pause the demo" : "Play the demo"} onClick={() => setPlaying(!playing)}>{playing ? <Pause /> : <Play />}</button>
      </div>
    </section>
  );
}
