import { jsonLd } from "@/lib/json-ld";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { BlogArt } from "@/components/blog/Art";
import { SeeYourBar } from "@/components/blog/parts";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { BLOG_POSTS, BLOG_TOPICS, BLOG_URL, blogJsonLd } from "@/lib/blog";

const TITLE = "Blog: free ways to get your startup seen — StartupBar";
const DESCRIPTION = "Free ways to get traffic, listings and first users for your startup, and how StartupBar shows it on other founders’ sites.";

export const Route = createFileRoute("/blog/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: BLOG_URL },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: BLOG_URL }],
    scripts: [{ type: "application/ld+json", children: jsonLd(blogJsonLd()) }],
  }),
  component: BlogPage,
});

const topicId = (topic: string) => topic.toLowerCase().replaceAll(" ", "-");

function BlogPage() {
  return (
    <div className="blog">
      <SiteHeader />
      <main className="blog-home">
        <h1>Get your startup seen. <span>Without an ad budget.</span></h1>
        <p className="blog-lead">Free ways to get visitors, and how StartupBar puts your startup on other founders’ sites.</p>
        <nav className="blog-topics" aria-label="Topics">{BLOG_TOPICS.map((t) => <a key={t} href={`#${topicId(t)}`}>{t}</a>)}</nav>
        {BLOG_TOPICS.map((topic) => (
          <section key={topic} id={topicId(topic)} className="blog-topic">
            <h2>{topic}</h2>
            <div className="blog-list">
              {BLOG_POSTS.filter((p) => p.topic === topic).map((p) => (
                <Link key={p.slug} to="/blog/$slug" params={{ slug: p.slug }} className="blog-card">
                  <BlogArt slug={p.slug} />
                  <small>{p.minutes} min read</small>
                  <h3>{p.title}</h3>
                  <p>{p.description}</p>
                  <span>Read it <ArrowRight aria-hidden="true" /></span>
                </Link>
              ))}
            </div>
          </section>
        ))}
        <SeeYourBar />
      </main>
      <SiteFooter />
    </div>
  );
}
