import { describe, expect, it } from "vitest";
import { jsonLd } from "./json-ld";
import { GOOGLE_ANALYTICS_SNIPPET } from "./analytics";

describe("jsonLd", () => {
  it("can't be cut off by a script tag in the text, and still reads the same", () => {
    const data = { text: '<script src="x"></script> done' };
    expect(jsonLd(data)).not.toContain("<");
    expect(JSON.parse(jsonLd(data))).toEqual(data);
  });
});

describe("Google Analytics snippet", () => {
  const run = (pathname: string) => {
    const added: { src?: string }[] = [];
    const window: Record<string, unknown> = {};
    const document = { createElement: () => ({}), head: { appendChild: (el: { src?: string }) => added.push(el) } };
    new Function("location", "window", "document", `with (window) { ${GOOGLE_ANALYTICS_SNIPPET} }`)({ pathname }, window, document);
    return { added, window };
  };
  it("loads on our own pages", () => {
    const { added, window } = run("/pricing");
    expect(added[0].src).toContain("googletagmanager.com");
    expect((window.dataLayer as unknown[]).length).toBe(2);
  });
  it("stays out of the bar on members' sites", () => {
    const { added, window } = run("/widget/bar");
    expect(added).toHaveLength(0);
    expect(window.gtag).toBeUndefined();
  });
});
