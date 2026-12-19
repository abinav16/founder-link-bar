import { describe, expect, it, vi } from "vitest";
import { findBar } from "../../supabase/functions/send-weekly-digest/find-bar";
import { pausedEmail } from "../../supabase/functions/send-weekly-digest/pause-email";
import { stripHtmlComments } from "./widget-install-evidence";
import { getPickWeights, weightedPick } from "./pick-weights";

const bar = '<script async src="https://startupbar.co/widget/loader.js" data-startup-id="abc"></script>';
const site = (files: Record<string, string | number>) => (async (url: string | URL | Request) => {
  const path = new URL(String(url)).pathname;
  const body = files[path] ?? 404;
  if (typeof body === "number") return new Response("", { status: body });
  return new Response(body, { headers: { "content-type": path.endsWith(".js") ? "text/javascript" : "text/html" } });
}) as typeof fetch;
const look = (files: Record<string, string | number>, inner: string | null = null) => findBar("https://example.com", inner, site(files));

describe("switched off code", () => {
  it("ignores code inside a comment", () => expect(stripHtmlComments(`<head><!-- ${bar} --></head>`)).toBe("<head></head>"));
  it("keeps live code when a script only mentions a comment mark", () => {
    const html = `<script>var a="<!--";</script>${bar}<!-- end -->`;
    expect(stripHtmlComments(html)).toContain("widget/loader.js");
  });
});

describe("looking for the bar before a pause", () => {
  it("finds it in the page or in the site's own scripts", async () => {
    expect(await look({ "/": bar })).toBe("present");
    expect(await look({ "/": '<script src="/app.js"></script>', "/app.js": 's.src="https://startupbar.co/widget/loader.js"' })).toBe("present");
  });
  it("finds it on the inner page it last reported from", async () =>
    expect(await look({ "/": "<p>hi</p>", "/app": bar }, "https://example.com/app")).toBe("present"));
  it("tells missing and switched off apart", async () => {
    expect(await look({ "/": "<p>hi</p>" })).toBe("missing");
    expect(await look({ "/": `<!-- ${bar} -->` })).toBe("switched_off");
    expect(await look({ "/": "<p>hi</p>" }, "https://example.com/deleted")).toBe("missing");
  });
  it("never decides when the site or one of its scripts cannot be read", async () => {
    expect(await look({ "/": 503 })).toBe("unknown");
    expect(await look({ "/": '<script src="/app.js"></script>', "/app.js": 500 })).toBe("unknown");
    expect(await look({ "/": "<p>hi</p>", "/app": 500 }, "https://example.com/app")).toBe("unknown");
  });
});

it("never shows a paused startup, and keeps everyone else at 1 or more", async () => {
  const weights = await getPickWeights({ rpc: async () => ({ data: [{ startup_id: "paused", weight: 0 }, { startup_id: "small", weight: 0.4 }], error: null }) });
  expect(weights).toEqual({ paused: 0, small: 1 });
  for (const n of [0, 0.5, 0.999]) {
    vi.spyOn(Math, "random").mockReturnValue(n);
    expect(weightedPick([{ id: "paused" }, { id: "small" }], weights).id).toBe("small");
  }
  vi.restoreAllMocks();
});

it("writes the email without dashes or hyphens outside the code", () => {
  for (const state of ["missing", "switched_off"] as const) {
    const { subject, html } = pausedEmail({ choicesUrl: "https://startupbar.co/u/tok", firstName: "Sam", startupId: "abc", name: "Acme", websiteUrl: "https://acme.com", state });
    const text = html.replace(/<pre[\s\S]*?<\/pre>/, "").replace(/<[^>]+>/g, " ");
    expect(subject + text).not.toMatch(/[-–—]/);
    expect(html).toContain("data-startup-id=&quot;abc&quot;");
  }
});
