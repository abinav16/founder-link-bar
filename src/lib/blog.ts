/** Article details only. The text lives in src/content/blog/<slug>.md, or in src/components/blog for the first two. */
export type BlogPost = {
  slug: string;
  title: string;
  /** Shown in Google and on the blog page. */
  description: string;
  topic: string;
  minutes: number;
  /** YYYY-MM-DD */
  published: string;
  /** Read from the text file when the article has one. */
  sections?: readonly (readonly [id: string, label: string])[];
  /** Shown at the end of the article, and given to Google with it. Read from the text file when there is one. */
  questions?: readonly (readonly [q: string, a: string])[];
};
/** An article with its text read. */
export type FullPost = Required<BlogPost>;

/** The order topics are shown in on the blog page. */
export const BLOG_TOPICS = ["Built with AI", "Listing and launch", "Getting traffic", "Free marketing", "First users", "Our numbers"] as const;

/** Our own network, counted on `when`. Rounded down so they stay true as it moves. */
export const NETWORK_FACTS = {
  when: "Counted on 29 December 2026.",
  facts: [
    ["60+", "startup sites show the bar"],
    ["35,000", "bar views across them each week"],
    ["1,600+", "times a typical startup was shown in 30 days"],
  ],
} as const;

export const BLOG_URL = "https://startupbar.co/blog";
export const BLOG_AUTHOR = { name: "Abinav", role: "Founder of StartupBar", url: "https://x.com/danielabinav16" } as const;

/** Visits to startupbar.co in the 30 days before 29 December 2026, where the source was known. */
export const SITE_VISITS = [["Google", 84], ["Reddit", 66], ["X", 18]] as const;


export const BLOG_POSTS = [
  {
    slug: "free-startup-listing-sites",
    title: "Free startup listing sites in 2026, checked one by one",
    description: "Which startup listing sites are still free in 2026, how long each one takes, and how StartupBar keeps you visible after launch day.",
    topic: "Listing and launch",
    minutes: 5,
    published: "2026-12-29",
    sections: [["free", "The free ones"], ["startupbar", "After launch day: StartupBar"], ["paid", "No longer free"], ["order", "Which to do first"], ["prepare", "What to prepare"], ["questions", "Common questions"]],
    questions: [
      ["Where can I list my startup for free?", "DevHunt, TinyLaunch, Launching Next, Startup Stash, Uneed, Fazier and AlternativeTo all have a free option. StartupBar is free for your first startup if you show its bar on your site, or $19 a month or $149 a year without the bar."],
      ["Is BetaList free?", "No. Its FAQ says all submissions are paid, with a refund if they don’t pick you."],
      ["How long does a free listing take?", "It depends on the site. Uneed gives you a date at least 50 days away, Fazier lists you within 30 days, and Startup Stash can take a few weeks. StartupBar reviews most startups within 24 to 48 hours."],
      ["What is the difference between StartupBar and a directory?", "A directory puts you on a page that people have to visit. StartupBar shows you in a small bar on other startups’ own sites, while people are already there."],
    ],
  },
  {
    slug: "get-website-traffic-without-social-media",
    title: "How to get traffic to your website without social media",
    description: "Six free ways to get visitors without posting or ads, and how StartupBar puts your startup on other founders’ sites.",
    topic: "Getting traffic",
    minutes: 5,
    published: "2026-12-29",
    sections: [["numbers", "What posting did for us"], ["startupbar", "How StartupBar solves this"], ["ways", "Five more ways"], ["skip", "What I would skip"], ["month", "A simple first month"], ["questions", "Common questions"]],
    questions: [
      ["How can I get traffic to my website for free?", "Show your startup on other founders’ sites with StartupBar, answer questions people search on Google, and list your product where people compare tools. None of these needs ads."],
      ["Can I get visitors without social media?", "Yes. Search, listings, a small free tool, partner sites and your own happy users all bring people without a single post."],
      ["How fast does StartupBar start working?", "Most startups are reviewed within 24 to 48 hours. Once you’re approved and the bar is on your site, your startup starts showing on other sites."],
      ["Is StartupBar free?", "Yes, your first startup is free as long as the bar stays on your site. If you don’t want a bar, the Supporter plan lists you without one for $19 a month or $149 a year."],
    ],
  },
  { slug: "do-traffic-exchanges-work", title: "Do traffic exchanges work? What’s real and what’s fake", description: "Classic traffic exchanges raise your visitor number and little else. How to spot the fake ones, and how StartupBar is different.", topic: "Getting traffic", minutes: 3, published: "2026-12-29" },
  { slug: "how-many-clicks-does-a-startup-get", title: "How many clicks does a small startup really get?", description: "Real numbers from 64 small startups over 30 days: how often they were shown, how many people clicked, and what a normal month looks like.", topic: "Our numbers", minutes: 3, published: "2026-12-29" },
  { slug: "product-hunt-alternatives", title: "Product Hunt alternatives in 2026, compared", description: "Seven places to launch instead of Product Hunt: who each one suits, what’s free, what the catch is, and how to be seen after launch day.", topic: "Listing and launch", minutes: 3, published: "2026-12-29" },
  { slug: "where-to-launch-your-startup", title: "Where to launch your startup, by who you sell to", description: "The best place to launch depends on your customers. Where to go for developers, founders, local businesses and phone users, and in what order.", topic: "Listing and launch", minutes: 3, published: "2026-12-29" },
  { slug: "startup-launch-checklist", title: "Startup launch checklist: before, during and after", description: "A short launch checklist for small startups: what to test the week before, what to do on the day, and how to keep visitors coming afterwards.", topic: "Listing and launch", minutes: 3, published: "2026-12-29" },
  { slug: "list-your-website-for-free", title: "Where can I list my website for free?", description: "Free places to list a local business or an online startup, which ones Google doesn’t allow, and which listings to avoid.", topic: "Listing and launch", minutes: 3, published: "2026-12-29" },
  { slug: "traffic-to-a-new-website", title: "How to get traffic to a new website, starting from zero", description: "What to do in the first month of a new website, which ways are fast and which are slow, and how StartupBar shows you on other sites.", topic: "Getting traffic", minutes: 3, published: "2026-12-29" },
  { slug: "why-is-my-website-not-getting-traffic", title: "Why is my website not getting traffic?", description: "Find out in five minutes which of four problems you have, and what to do about each one.", topic: "Getting traffic", minutes: 3, published: "2026-12-29" },
  { slug: "website-not-showing-on-google", title: "Why is my website not showing up on Google?", description: "How to check if your site is really missing from Google, the five usual reasons, and what Search Console’s messages mean in plain words.", topic: "Getting traffic", minutes: 3, published: "2026-12-29" },
  { slug: "free-marketing-ideas-for-startups", title: "15 free marketing ideas for startups, sorted by time", description: "Free marketing ideas you can do in ten minutes, an hour or an afternoon, and which ones keep working after you stop.", topic: "Free marketing", minutes: 3, published: "2026-12-29" },
  { slug: "free-marketing-tools-for-startups", title: "Free marketing tools for startups, and where free ends", description: "Nine marketing tools a small startup can use without paying, with the real limits of each free plan.", topic: "Free marketing", minutes: 3, published: "2026-12-29" },
  { slug: "market-your-startup-with-no-money", title: "How to market your startup with no money", description: "A five hour weekly plan to promote your startup or website for free: be seen, be found, talk to users, fix one leak and check the numbers.", topic: "Free marketing", minutes: 3, published: "2026-12-29" },
  { slug: "how-to-promote-your-app-for-free", title: "How to promote your app for free", description: "Free ways to promote an iPhone or Android app: a clearer store page, your own website, other founders’ sites, and asking Apple to feature you.", topic: "Free marketing", minutes: 4, published: "2026-12-29" },
  { slug: "cross-promotion-for-startups", title: "Cross promotion for startups, with real examples", description: "How two small startups can send each other customers for free: real examples, how to find a good match, and five ways to swap.", topic: "Free marketing", minutes: 3, published: "2026-12-29" },
  { slug: "get-first-users-for-your-app", title: "How to get the first users for your app", description: "How to find first users for a phone app: test versions, a clear store page, and a simple website that other startups’ sites can show.", topic: "First users", minutes: 3, published: "2026-12-29" },
  { slug: "first-customers-for-saas", title: "How to get the first customers for your SaaS", description: "How to go from people who try it to people who pay: set them up by hand, charge early, and get seen by founders who buy software.", topic: "First users", minutes: 3, published: "2026-12-29" },
  { slug: "first-100-users", title: "How to get your first 100 users", description: "Your first 100 users come in three groups, and each needs something different. What to do at 10, at 50 and at 100.", topic: "First users", minutes: 3, published: "2026-12-29" },
  { slug: "get-users-for-your-lovable-app", title: "I built my app with Lovable. How do I get users?", description: "Your Lovable app is live and nobody came. The free SEO scan most people miss, when to get a domain, and how to be seen while you wait for Google.", topic: "Built with AI", minutes: 4, published: "2026-12-30" },
  { slug: "get-users-for-your-bolt-app", title: "How to get users for your Bolt app", description: "Bring people to a Bolt.new app: the free plan’s traffic limit, fixing how your link looks, and getting shown on other startups’ sites.", topic: "Built with AI", minutes: 4, published: "2026-12-30" },
  { slug: "get-users-for-your-cursor-app", title: "You built it in Cursor. Now get your first users", description: "What a Cursor (now Grok Build) app is often missing before launch, a prompt that tests your sign up, and one line that brings visitors.", topic: "Built with AI", minutes: 4, published: "2026-12-30" },
  { slug: "get-users-for-your-claude-app", title: "Built with Claude? How to turn it into a site people visit", description: "Why a claude.ai page isn’t a home for your startup, how to use Opus 5.6 as a tough critic, and how to run StartupBar from inside Claude.", topic: "Built with AI", minutes: 3, published: "2026-12-30" },
  { slug: "get-users-for-your-chatgpt-app", title: "How to get visitors to a site you built with ChatGPT", description: "New ChatGPT sites are private by default. How to open yours, what to ask GPT-6.3 Astra for, the hosting dates to know, and how to be seen.", topic: "Built with AI", minutes: 4, published: "2026-12-30" },
] as const satisfies readonly BlogPost[];

export type BlogSlug = (typeof BLOG_POSTS)[number]["slug"];

export const findPost = (slug: string) => BLOG_POSTS.find((p) => p.slug === slug);

/** What to read next: the same topic first, then the two articles most people start with. */
export const nextPosts = (slug: string) => {
  const topic = findPost(slug)?.topic;
  const others = BLOG_POSTS.filter((p) => p.slug !== slug);
  return [...others.filter((p) => p.topic === topic), ...others.filter((p) => p.topic !== topic)].slice(0, 4);
};
export const postPath = (slug: string) => `/blog/${slug}`;

/** The article's poster with its title, for Google and for links shared elsewhere. 1200 x 675. */
export const postImage = (slug: string) => `https://startupbar.co/blog-images/${slug}.jpg`;

export const postDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** What Google reads about the blog page: the blog and every article in it. */
export const blogJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "Blog",
  "@id": `${BLOG_URL}#blog`,
  url: BLOG_URL,
  name: "StartupBar blog",
  inLanguage: "en",
  publisher: { "@type": "Organization", name: "StartupBar", url: "https://startupbar.co" },
  blogPost: BLOG_POSTS.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: `${BLOG_URL}/${p.slug}`, datePublished: p.published, image: postImage(p.slug) })),
});

/** What Google reads about an article. */
export function postJsonLd(post: FullPost) {
  const url = `${BLOG_URL}/${post.slug}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        url,
        mainEntityOfPage: url,
        headline: post.title,
        description: post.description,
        datePublished: post.published,
        dateModified: post.published,
        image: postImage(post.slug),
        inLanguage: "en",
        author: { "@type": "Person", name: BLOG_AUTHOR.name, url: BLOG_AUTHOR.url },
        publisher: { "@type": "Organization", name: "StartupBar", url: "https://startupbar.co" },
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#questions`,
        mainEntity: post.questions.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "StartupBar", item: "https://startupbar.co" },
          { "@type": "ListItem", position: 2, name: "Blog", item: BLOG_URL },
          { "@type": "ListItem", position: 3, name: post.title, item: url },
        ],
      },
    ],
  };
}
