import { jsonLd } from "@/lib/json-ld";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { ArticleText } from "@/components/blog/ArticleText";
import { BlogArt } from "@/components/blog/Art";
import { FreeListingSites } from "@/components/blog/FreeListingSites";
import { TrafficWithoutSocial } from "@/components/blog/TrafficWithoutSocial";
import { SeeYourBar } from "@/components/blog/parts";
import { SiteFooter } from "@/components/SiteFooter";
import { SupporterCard } from "@/components/SupporterCard";
import { SiteHeader } from "@/components/SiteHeader";
import { BLOG_AUTHOR, BLOG_URL, findPost, nextPosts, postDate, postJsonLd, postImage, type BlogSlug, type FullPost } from "@/lib/blog";
import { parseArticle, type Block } from "@/lib/blog-text";

/** Each text file is loaded only when its article is opened. */
const FILES = import.meta.glob<string>("../content/blog/*.md", { query: "?raw", import: "default" });

/** The first two articles are components; the rest are text files. */
const TEXT: Partial<Record<BlogSlug, ComponentType<Pick<FullPost, "questions">>>> = {
  "free-startup-listing-sites": FreeListingSites,
  "get-website-traffic-without-social-media": TrafficWithoutSocial,
};

export const Route = createFileRoute("/blog/$slug")({
  loader: async ({ params }): Promise<FullPost & { slug: BlogSlug; blocks: Block[] }> => {
    const post = findPost(params.slug);
    if (!post) throw notFound();
    if ("sections" in post) return { ...post, blocks: [] };
    const { blocks, sections, questions } = parseArticle(await FILES[`../content/blog/${post.slug}.md`]());
    return { ...post, blocks, sections, questions };
  },
  head: ({ loaderData: post }) => {
    if (!post) return { meta: [{ title: "Article not found — StartupBar" }, { name: "robots", content: "noindex" }] };
    const url = `${BLOG_URL}/${post.slug}`;
    return {
      meta: [
        { title: `${post.title} — StartupBar` },
        { name: "description", content: post.description },
        { name: "author", content: BLOG_AUTHOR.name },
        { property: "og:title", content: post.title },
        { property: "og:description", content: post.description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { property: "article:published_time", content: post.published },
        { property: "og:image", content: postImage(post.slug) },
        { property: "og:image:height", content: "675" },
        { property: "og:image:alt", content: post.title },
        { name: "twitter:image", content: postImage(post.slug) },
        { name: "twitter:title", content: post.title },
        { name: "twitter:description", content: post.description },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [{ type: "application/ld+json", children: jsonLd(postJsonLd(post)) }],
    };
  },
  component: ArticlePage,
});

/** The section being read: the last heading that has passed the top third of the screen. */
function useCurrentSection(ids: readonly string[]) {
  const [current, setCurrent] = useState(ids[0]);
  useEffect(() => {
    const onScroll = () => setCurrent(ids.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < window.innerHeight / 3).at(-1) ?? ids[0]);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [ids]);
  return current;
}

function Contents({ sections }: { sections: readonly (readonly [string, string])[] }) {
  const [ids] = useState(() => sections.map(([id]) => id));
  const current = useCurrentSection(ids);
  return <nav className="blog-toc" aria-label="In this article">{sections.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={current === id || undefined}>{label}</a>)}</nav>;
}

function ArticlePage() {
  const post = Route.useLoaderData();
  const Text = TEXT[post.slug];
  return (
    <div className="blog">
      <SiteHeader />
      <main>
        <article>
          <header className="blog-head">
            <Link to="/blog" className="blog-back"><ArrowLeft aria-hidden="true" />All articles</Link>
            <h1>{post.title}</h1>
            <p>By <a href={BLOG_AUTHOR.url} target="_blank" rel="noopener noreferrer author">{BLOG_AUTHOR.name}</a>, {BLOG_AUTHOR.role} · <time dateTime={post.published}>{postDate(post.published)}</time> · {post.minutes} min read</p>
          </header>
          <BlogArt slug={post.slug} />
          <div className="blog-cols">
            <div className="blog-side">
              <Contents key={post.slug} sections={post.sections} />
              <Link to="/apply" className="blog-side-cta"><strong>Get shown on other startup sites</strong><span>Join free <ArrowRight aria-hidden="true" /></span></Link>
            </div>
            <div className="blog-text">{Text ? <Text questions={post.questions} /> : <ArticleText blocks={post.blocks} />}<SupporterCard /></div>
          </div>
        </article>
        <SeeYourBar />
        <section className="blog-next">
          <h2>Read next</h2>
          <div className="blog-list">
            {nextPosts(post.slug).map((p) => (
              <Link key={p.slug} to="/blog/$slug" params={{ slug: p.slug }} className="blog-row">
                <span><small>{p.topic} · {p.minutes} min read</small><strong>{p.title}</strong></span><ArrowRight aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
