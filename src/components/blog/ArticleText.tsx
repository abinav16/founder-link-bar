import { Link } from "@tanstack/react-router";
import type { CSSProperties } from "react";
import { inline, type Block } from "@/lib/blog-text";
import { HowStartupBarHelps, Out, Prompt, Questions, ShortAnswer } from "./parts";

const Inline = ({ text }: { text: string }) => (
  <>
    {inline(text).map((part, i) => {
      if ("bold" in part) return <strong key={i}><Inline text={part.text} /></strong>;
      if (!("href" in part) || !part.href) return part.text;
      if (part.href.startsWith("/")) return <Link key={i} to={part.href as never}>{part.text}</Link>;
      return <Out key={i} href={part.href}>{part.text}</Out>;
    })}
  </>
);

function TextBlock({ block: b }: { block: Block }) {
  switch (b.kind) {
    case "h2": return <h2 id={b.id}>{b.text}</h2>;
    case "h3": return <h3>{b.text}</h3>;
    case "short": return <ShortAnswer><p><Inline text={b.text} /></p></ShortAnswer>;
    case "note": return <p className="blog-note"><Inline text={b.text} /></p>;
    case "ul": return <ul>{b.items.map((t) => <li key={t}><Inline text={t} /></li>)}</ul>;
    case "ol": return <ol>{b.items.map((t) => <li key={t}><Inline text={t} /></li>)}</ol>;
    case "how": return <HowStartupBarHelps />;
    case "prompt": return <Prompt tool={b.tool} text={b.text} />;
    case "questions": return <Questions items={b.items} />;
    case "bars": {
      const most = Math.max(...b.bars.map((x) => x.value));
      return (
        <figure className="blog-bars is-wide">
          {b.bars.map((x) => <div key={x.label}><span>{x.label}</span><i style={{ width: `${(x.value / most) * 100}%` }} aria-hidden="true" /><b>{x.value.toLocaleString("en-US")}</b></div>)}
        </figure>
      );
    }
    case "table": return (
      <div className="blog-table is-text" role="table" style={{ "--cols": b.head.length - 1 } as CSSProperties}>
        <div role="row" className="is-head">{b.head.map((h) => <span role="columnheader" key={h}>{h}</span>)}</div>
        {b.rows.map((r) => (
          <div role="row" key={r.cells[0]} className={r.ours ? "is-ours" : undefined}>
            {r.cells.map((c, i) => i === 0
              ? <span role="cell" key={i}><strong><Inline text={c} /></strong></span>
              : <span role="cell" key={i} data-label={b.head[i]}><Inline text={c} /></span>)}
          </div>
        ))}
      </div>
    );
    default: return <p><Inline text={b.text} /></p>;
  }
}

/** An article from src/content/blog. */
export const ArticleText = ({ blocks }: { blocks: Block[] }) => <>{blocks.map((b, i) => <TextBlock key={i} block={b} />)}</>;
