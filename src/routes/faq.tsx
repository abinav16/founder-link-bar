import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Plus, Search } from "lucide-react";
import { Fragment, useEffect, useMemo, useState, type MouseEvent } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { answerBlocks, FAQS, FAQ_TOPICS, faqTopicId, POPULAR_FAQS } from "@/lib/faq";
import { jsonLd } from "@/lib/json-ld";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "How StartupBar works: your questions answered" },
      {
        name: "description",
        content:
          "How to add the StartupBar bar to your site, who can join, how your startup is shown on other sites, and how payments and refunds work.",
      },
      { property: "og:title", content: "How StartupBar works: your questions answered" },
      {
        property: "og:description",
        content:
          "Adding the bar, who can join, how your startup is shown, and how payments and refunds work.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://startupbar.co/faq" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://startupbar.co/faq" }],
    scripts: [
      {
        type: "application/ld+json",
        children: jsonLd({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }),
      },
    ],
  }),
  component: FaqPage,
});

const LINKS = /(hello@startupbar\.co|Apply page|Account page|Privacy Policy)/;

function Linked({ text }: { text: string }) {
  return text.split(LINKS).map((part, i) => (
    <Fragment key={i}>
      {part === "hello@startupbar.co" ? <a href="mailto:hello@startupbar.co">{part}</a>
        : part === "Apply page" ? <Link to="/apply">{part}</Link>
        : part === "Account page" ? <Link to="/account">{part}</Link>
        : part === "Privacy Policy" ? <Link to="/privacy">{part}</Link>
        : part}
    </Fragment>
  ));
}

function Answer({ text }: { text: string }) {
  return (
    <div className="faq-answer">
      {answerBlocks(text).map((b, i) => {
        if (b.kind === "text") return <p key={i}><Linked text={b.text} /></p>;
        if (b.kind === "code") return <pre key={i} tabIndex={0}><code>{b.text}</code></pre>;
        const List = b.kind === "steps" ? "ol" : "ul";
        return <List key={i}>{b.items.map((item) => <li key={item}><Linked text={item} /></li>)}</List>;
      })}
    </div>
  );
}

/** Our own bar, showing the questions people ask most. */
function QuestionBar({ onPick }: { onPick: (id: string) => void }) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setAt((n) => (n + 1) % POPULAR_FAQS.length), 5000);
    return () => window.clearInterval(timer);
  }, [paused]);
  const item = POPULAR_FAQS[at];
  return (
    <a
      href={`#${item.id}`}
      className="faq-bar"
      onClick={(e) => { e.preventDefault(); onPick(item.id); }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <b>STARTUPBAR</b>
      <span key={item.id}><strong>{item.q}</strong> <em>{item.hint}</em></span>
      <i>See answer <ArrowRight aria-hidden="true" /></i>
    </a>
  );
}

function useCurrentTopic(topics: string) {
  const [current, setCurrent] = useState("");
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setCurrent(e.target.id); }),
      { rootMargin: "-25% 0px -65% 0px" },
    );
    document.querySelectorAll(".faq-topic").forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, [topics]);
  return current;
}

function FaqPage() {
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<{ id: string } | null>(null);

  const topics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_TOPICS.map((topic) => ({
      topic,
      id: faqTopicId(topic),
      items: FAQS.filter((f) => f.cat === topic && (!q || `${f.q} ${f.a}`.toLowerCase().includes(q))),
    })).filter((t) => t.items.length > 0);
  }, [query]);
  const found = topics.reduce((n, t) => n + t.items.length, 0);
  const current = useCurrentTopic(topics.map((t) => t.id).join());

  // Links like /faq#widget-not-showing open that answer.
  useEffect(() => {
    const read = () => {
      const id = window.location.hash.slice(1);
      if (FAQS.some((f) => f.id === id)) { setQuery(""); setTarget({ id }); }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  useEffect(() => {
    if (!target) return;
    const el = document.getElementById(target.id);
    if (!(el instanceof HTMLDetailsElement)) return;
    el.open = true;
    el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, [target]);

  const pick = (id: string) => {
    window.history.replaceState(window.history.state, "", `#${id}`);
    setQuery("");
    setTarget({ id });
  };
  const goToTopic = (e: MouseEvent, id: string) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <div className="blog">
      <SiteHeader />
      <main className="faq">
        <header className="faq-hero">
          <QuestionBar onPick={pick} />
          <div>
            <h1>Got a question? <span>Find your answer.</span></h1>
            <label className="faq-search">
              <Search aria-hidden="true" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try “refund” or “mobile”" aria-label="Search the questions" />
            </label>
          </div>
        </header>

        <div className="faq-cols">
          <nav className="faq-nav" aria-label="Topics">
            {topics.map((t) => (
              <a key={t.id} href={`#${t.id}`} aria-current={current === t.id ? "true" : undefined} onClick={(e) => goToTopic(e, t.id)}>
                {t.topic} <small>{t.items.length}</small>
              </a>
            ))}
          </nav>
          <div>
            <p className="faq-found" role="status">{query.trim() ? `${found} ${found === 1 ? "answer" : "answers"} for “${query.trim()}”` : ""}</p>
            {topics.map((t) => (
              <section key={t.id} id={t.id} className="faq-topic">
                <h2>{t.topic}</h2>
                {t.items.map((f) => (
                  <details key={f.id} id={f.id}>
                    <summary><h3>{f.q}</h3><Plus aria-hidden="true" /></summary>
                    <Answer text={f.a} />
                  </details>
                ))}
              </section>
            ))}
            {found === 0 && <p className="faq-none">Nothing here yet. Try another word, or email me at <a href="mailto:hello@startupbar.co">hello@startupbar.co</a>.</p>}
          </div>
        </div>

        <aside className="blog-cta">
          <h2>Still not sure?</h2>
          <p>Email me and I’ll answer you myself.</p>
          <div className="faq-end">
            <a href="mailto:hello@startupbar.co">hello@startupbar.co</a>
            <Link to="/apply">Join free <ArrowRight aria-hidden="true" /></Link>
          </div>
        </aside>
      </main>
      <SiteFooter />
    </div>
  );
}
