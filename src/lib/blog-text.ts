/**
 * Articles written as plain text files in src/content/blog/<slug>.md, a small
 * part of Markdown plus a few blocks of our own:
 *   > the short answer            ~ a small note
 *   ## id | Heading               | table | rows |   ("|*" marks our own row)
 *   [[how]]  the StartupBar box   [[bars 6=Typical | 16=Top tenth]]  a bar chart
 *   [[prompt lovable | text]]  something to paste into that tool, with a copy button
 *   Q: / A:  common questions, also given to Google
 */
export type Block =
  | { kind: "p" | "h3" | "short" | "note"; text: string }
  | { kind: "h2"; id: string; text: string }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "table"; head: string[]; rows: { ours: boolean; cells: string[] }[] }
  | { kind: "bars"; bars: { value: number; label: string }[] }
  | { kind: "how" }
  | { kind: "prompt"; tool: string; text: string }
  | { kind: "questions"; items: [q: string, a: string][] };

const cells = (line: string) => line.replace(/^\|\*?/, "").replace(/\|\s*$/, "").split("|").map((c) => c.trim());

function parseBlock(raw: string): Block {
  const lines = raw.split("\n").map((l) => l.trim());
  const [first] = lines;
  const text = lines.join(" ");
  if (first.startsWith("## ")) {
    const [id, ...title] = first.slice(3).split("|");
    return { kind: "h2", id: id.trim(), text: title.join("|").trim() };
  }
  if (first.startsWith("### ")) return { kind: "h3", text: text.slice(4) };
  if (first.startsWith("> ")) return { kind: "short", text: text.slice(2) };
  if (first.startsWith("~ ")) return { kind: "note", text: text.slice(2) };
  if (first === "[[how]]") return { kind: "how" };
  if (first.startsWith("[[prompt ")) {
    const [tool, ...words] = text.slice(9, -2).split("|");
    return { kind: "prompt", tool: tool.trim(), text: words.join("|").trim() };
  }
  if (first.startsWith("[[bars ")) {
    return { kind: "bars", bars: text.slice(7, -2).split("|").map((b) => { const [value, ...label] = b.split("="); return { value: Number(value), label: label.join("=").trim() }; }) };
  }
  if (first.startsWith("|")) return { kind: "table", head: cells(first), rows: lines.slice(1).map((l) => ({ ours: l.startsWith("|*"), cells: cells(l) })) };
  if (first.startsWith("Q: ")) {
    const items: [string, string][] = [];
    for (const l of lines) {
      if (l.startsWith("Q: ")) items.push([l.slice(3), ""]);
      else items[items.length - 1][1] = l.replace(/^A: /, "");
    }
    return { kind: "questions", items };
  }
  if (first.startsWith("- ")) return { kind: "ul", items: lines.map((l) => l.slice(2)) };
  if (/^\d+\. /.test(first)) return { kind: "ol", items: lines.map((l) => l.replace(/^\d+\. /, "")) };
  return { kind: "p", text };
}

export function parseArticle(source: string) {
  const blocks = source.trim().split(/\n\s*\n/).map(parseBlock);
  return {
    blocks,
    sections: blocks.flatMap((b) => (b.kind === "h2" ? [[b.id, b.text] as const] : [])),
    questions: blocks.flatMap((b) => (b.kind === "questions" ? b.items : [])),
    /** Rounded up at 220 words a minute. */
    minutes: Math.max(2, Math.ceil(source.split(/\s+/).length / 220)),
  };
}

/** Splits a line into plain text, **bold** and [links](address). */
export const inline = (text: string) => text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).filter(Boolean).map((part) => {
  if (part.startsWith("**")) return { bold: true as const, text: part.slice(2, -2) };
  const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
  return link ? { text: link[1], href: link[2] } : { text: part };
});
