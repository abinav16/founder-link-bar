import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { isAppOnly } from "@/lib/app-links";
import { startApplicationFor } from "@/lib/apply-draft";
import { NETWORK_FACTS } from "@/lib/blog";
import { isTool, TOOL_NAMES, ToolLogo } from "./ToolLogo";

/** A link to another website. */
export const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

/** The short answer, for people who won't read the rest. */
export const ShortAnswer = ({ children }: { children: ReactNode }) => (
  <aside className="blog-short"><strong>The short answer</strong>{children}</aside>
);

/** How StartupBar answers the article's problem, with our real numbers. */
export const HowStartupBarHelps = () => (
  <div className="blog-how">
    <ol>
      <li><strong>Add one line of code.</strong> A thin bar appears at the top or bottom of your site.</li>
      <li><strong>Your startup goes on other founders’ sites.</strong> Their visitors see your name and one line, and can click through to you.</li>
      <li><strong>See what you get.</strong> Your dashboard shows your views and clicks, day by day.</li>
    </ol>
    <dl>{NETWORK_FACTS.facts.map(([n, label]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
    <p className="blog-note">{NETWORK_FACTS.when} Views aren’t clicks, and we don’t promise a number of either. The more visitors your site brings, the more often you’re shown.</p>
    <Link to="/apply" className="blog-btn">Put my startup in the bar <ArrowRight aria-hidden="true" /></Link>
  </div>
);

/** Words to paste into an AI builder, under its own logo. */
export function Prompt({ tool, text }: { tool: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }); };
  if (!isTool(tool)) return null;
  return (
    <figure className="blog-prompt">
      <figcaption><span><ToolLogo tool={tool} size={24} id="prompt" /></span>Paste this into {TOOL_NAMES[tool]}</figcaption>
      <p>{text}</p>
      <button type="button" onClick={copy}>{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}<span aria-live="polite">{copied ? "Copied" : "Copy"}</span></button>
    </figure>
  );
}

/** Real questions and short answers. The same list goes to Google with the article. */
export const Questions = ({ items }: { items: readonly (readonly [q: string, a: string])[] }) => (
  <div className="blog-faq">{items.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
);

/** The invitation at the end of every article: type your site and start. */
export function SeeYourBar() {
  const navigate = useNavigate();
  const [site, setSite] = useState("");
  const go = () => {
    const raw = site.trim().replace(/^@/, "");
    if (!raw) { void navigate({ to: "/apply" }); return; }
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    startApplicationFor(url);
    void navigate({ to: "/apply", search: { url } as never });
  };
  return (
    <aside className="blog-cta">
      <h2>See your startup in the bar</h2>
      <p>Join {NETWORK_FACTS.facts[0][0]} startup sites that show each other to their visitors. Your first startup is free.</p>
      <form onSubmit={(e) => { e.preventDefault(); go(); }}>
        <input value={site} onChange={(e) => setSite(e.target.value)} placeholder="yourstartup.com" aria-label="Your startup’s website" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} />
        <button type="submit">{isAppOnly(site) ? "Continue" : "Join free"} <ArrowRight aria-hidden="true" /></button>
      </form>
    </aside>
  );
}
