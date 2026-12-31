import { describe, expect, it } from "vitest";
import { answerBlocks, FAQS, FAQ_TOPICS, faqTopicId, POPULAR_FAQS } from "./faq";

describe("faq", () => {
  it("gives every question its own link and a topic the page shows", () => {
    const ids = [...FAQS.map((f) => f.id), ...FAQ_TOPICS.map(faqTopicId)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FAQS) expect(FAQ_TOPICS).toContain(f.cat);
  });

  it("only promotes questions that exist", () => {
    for (const p of POPULAR_FAQS) expect(FAQS.some((f) => f.id === p.id)).toBe(true);
  });

  it("splits lists, steps and code out of an answer", () => {
    expect(answerBlocks("Two ways:\n\n• One\n• Two\n\n1. First\n\n<script></script>\n\nDone.")).toEqual([
      { kind: "text", text: "Two ways:" },
      { kind: "list", items: ["One", "Two"] },
      { kind: "steps", items: ["First"] },
      { kind: "code", text: "<script></script>" },
      { kind: "text", text: "Done." },
    ]);
  });
});
