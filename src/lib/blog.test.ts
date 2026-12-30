import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLOG_POSTS, BLOG_TOPICS, findPost, nextPosts, postDate, postJsonLd, type FullPost } from "./blog";
import { isTool } from "@/components/blog/ToolLogo";
import { inline, parseArticle } from "./blog-text";
import { renderSitemap } from "./sitemap";

const COMPONENTS: Record<string, string> = {
  "free-startup-listing-sites": "FreeListingSites",
  "get-website-traffic-without-social-media": "TrafficWithoutSocial",
};
const source = (slug: string) => readFileSync(COMPONENTS[slug] ? `src/components/blog/${COMPONENTS[slug]}.tsx` : `src/content/blog/${slug}.md`, "utf8");
const FULL = BLOG_POSTS.map((p): FullPost => ("sections" in p ? p : { ...p, ...parseArticle(source(p.slug)) }));

describe("blog", () => {
  it("lists the blog and every article in the sitemap once", () => {
    const xml = renderSitemap([]);
    for (const path of ["/blog", ...BLOG_POSTS.map((p) => `/blog/${p.slug}`)]) expect(xml.split(`<loc>https://startupbar.co${path}</loc>`)).toHaveLength(2);
  });
  it("has a unique address and a description Google can show whole", () => {
    expect(new Set(BLOG_POSTS.map((p) => p.slug)).size).toBe(BLOG_POSTS.length);
    for (const p of BLOG_POSTS) expect(p.description.length).toBeLessThanOrEqual(160);
  });
  it("has every section that its contents list links to", () => {
    for (const p of FULL.filter((x) => COMPONENTS[x.slug])) {
      expect([...source(p.slug).matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1])).toEqual(p.sections.map(([id]) => id));
    }
  });
  it("explains StartupBar, answers questions and shows the right reading time in every text file", () => {
    for (const p of FULL.filter((x) => !COMPONENTS[x.slug])) {
      const { blocks, minutes } = parseArticle(source(p.slug));
      expect(p.minutes, p.slug).toBe(minutes);
      expect(blocks.filter((b) => b.kind === "how"), p.slug).toHaveLength(1);
      expect(p.questions.length, p.slug).toBeGreaterThanOrEqual(3);
      for (const [q, a] of p.questions) { expect(q).toMatch(/\?$/); expect(a.length).toBeGreaterThan(20); }
      const ids = p.sections.map(([id]) => id);
      expect(new Set(ids).size, p.slug).toBe(ids.length);
      expect(ids).toContain("startupbar");
      for (const b of blocks) if (b.kind === "table") for (const r of b.rows) expect(r.cells, `${p.slug}: ${r.cells[0]}`).toHaveLength(b.head.length);
      for (const b of blocks) if (b.kind === "prompt") { expect(isTool(b.tool), p.slug).toBe(true); expect(b.text.length).toBeGreaterThan(40); }
      // Marks left in the text mean the reader would see raw ** or [ ].
      for (const b of blocks) if (b.kind === "p") for (const part of inline(b.text)) expect(part.text, p.slug).not.toMatch(/\*\*|\]\(|^[|#>]/);
    }
  });
  it("only links to our own articles that exist", () => {
    for (const p of BLOG_POSTS) for (const [, slug] of source(p.slug).matchAll(/\/blog\/([a-z0-9-]+)/g)) expect(findPost(slug), `${p.slug} links to ${slug}`).toBeDefined();
  });
  it("lists every article, with its current title, in the file AI tools read", () => {
    const llms = readFileSync("public/llms.txt", "utf8");
    for (const p of BLOG_POSTS) expect(llms).toContain(`- [${p.title}](https://startupbar.co/blog/${p.slug}): ${p.description}`);
  });
  it("shows every article under a topic, and suggests others", () => {
    for (const p of BLOG_POSTS) {
      expect(BLOG_TOPICS).toContain(p.topic);
      expect(nextPosts(p.slug).map((n) => n.slug)).not.toContain(p.slug);
    }
  });
  it("gives Google the same questions readers see, and a picture that exists", () => {
    for (const p of FULL) {
      const [article, faq] = postJsonLd(p)["@graph"] as unknown as [{ image: string }, { mainEntity: { name: string }[] }];
      expect(faq.mainEntity.map((q) => q.name)).toEqual(p.questions.map(([q]) => q));
      expect(existsSync(`public${new URL(article.image).pathname}`)).toBe(true);
    }
  });
  it("finds articles by address and nothing else", () => {
    expect(findPost("free-startup-listing-sites")?.topic).toBe("Listing and launch");
    expect(findPost("nope")).toBeUndefined();
  });
  it("describes the article for Google", () => {
    const [article] = postJsonLd(FULL[0])["@graph"];
    expect(article).toMatchObject({ "@type": "BlogPosting", headline: BLOG_POSTS[0].title, datePublished: "2026-12-29", url: "https://startupbar.co/blog/free-startup-listing-sites" });
    expect(postDate("2026-12-29")).toBe("29 December 2026");
  });
});
