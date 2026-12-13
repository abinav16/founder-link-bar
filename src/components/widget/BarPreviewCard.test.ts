import { describe, expect, it } from "vitest";
import { shortQuote } from "./BarPreviewCard";

describe("hover card quote", () => {
  it("uses only the founder's first sentence", () => {
    expect(shortQuote("I’ve always wanted to run a tech news site. Powered by my passion for AI, every article is curated.")).toBe("I’ve always wanted to run a tech news site.");
  });
  it("does not stop at a tiny opener or a dot inside a name", () => {
    expect(shortQuote("Hi. I built simpleq.io because queues are hard. More here.")).toBe("Hi. I built simpleq.io because queues are hard.");
  });
  it("shortens a long sentence at a whole word", () => {
    expect(shortQuote("I built Mouse Diagnostic because I game and wanted a quick way to check if my mouse was working.")).toBe("I built Mouse Diagnostic because I game and wanted a quick way to…");
  });
  it("removes typed quote marks and handles missing quotes", () => {
    expect(shortQuote('"Built for\n friends"')).toBe("Built for friends");
    for (const value of [null, undefined, "", "  "]) expect(shortQuote(value)).toBe("");
  });
});
