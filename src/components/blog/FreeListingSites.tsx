import { Link } from "@tanstack/react-router";
import type { FullPost } from "@/lib/blog";
import { HowStartupBarHelps, Out, Questions, ShortAnswer } from "./parts";

const FREE = [
  { name: "DevHunt", url: "https://devhunt.org/faq", good: "Developer tools", asks: "Nothing for a permanent page. Picking a launch week costs $49.", wait: "Not stated" },
  { name: "TinyLaunch", url: "https://tinylaunch.com/pricing", good: "Small products", asks: "Nothing for a standard launch. Their badge on your site if you want a stronger link back.", wait: "Standard queue" },
  { name: "Launching Next", url: "https://launchingnext.com/submit/", good: "Any new startup", asks: "Nothing. $99 gets you a review within one business day.", wait: "Not stated" },
  { name: "Startup Stash", url: "https://startupstash.com/add-listing/", good: "Tools founders use", asks: "A product their editors think fits.", wait: "Can be a few weeks" },
  { name: "Uneed", url: "https://www.uneed.best/submit-a-tool", good: "Tools and apps", asks: "A vote score of 10 to stay published.", wait: "At least 50 days" },
  { name: "Fazier", url: "https://fazier.com/submit", good: "Any new product", asks: "A link or badge to them on your site.", wait: "Up to 30 days" },
  { name: "AlternativeTo", url: "https://alternativeto.net/faq", good: "Apps that replace a known one", asks: "A finished product, in English. No early access.", wait: "No promise of a review" },
] as const;

export function FreeListingSites({ questions }: Pick<FullPost, "questions">) {
  return (
    <>
      <p>Most lists of startup directories are copied from other lists, so half of what they say is old. For this one, we checked each site’s own pages on 29 December 2026 and wrote down what it asks for.</p>
      <ShortAnswer>
        <p>List your startup on DevHunt, TinyLaunch and Launching Next first, because they ask for the least. Then add StartupBar, so people keep seeing you after launch day is over. BetaList is no longer free.</p>
      </ShortAnswer>

      <h2 id="free">The free ones</h2>
      <p>Every site here has a free option on its own page.</p>
      <div className="blog-table" role="table" aria-label="Free startup listing sites">
        <div role="row" className="is-head"><span role="columnheader">Site</span><span role="columnheader">Good for</span><span role="columnheader">What it asks for</span><span role="columnheader">Wait</span></div>
        <div role="row" className="is-ours">
          <span role="cell"><strong><Link to="/apply">StartupBar</Link></strong><small>Ours</small></span>
          <span role="cell" data-label="Good for">Software startups</span>
          <span role="cell" data-label="Asks for">Our small bar on your site. In return, you’re shown on other startups’ sites. Don’t want the bar? Supporter is $19 a month or $149 a year.</span>
          <span role="cell" data-label="Wait">Most reviewed in 24 to 48 hours</span>
        </div>
        {FREE.map((s) => (
          <div role="row" key={s.name}>
            <span role="cell"><strong><Out href={s.url}>{s.name}</Out></strong></span>
            <span role="cell" data-label="Good for">{s.good}</span>
            <span role="cell" data-label="Asks for">{s.asks}</span>
            <span role="cell" data-label="Wait">{s.wait}</span>
          </div>
        ))}
      </div>
      <p>Three more are worth your time. We found no fee on the pages we read, though they don’t promise it’s free either:</p>
      <ul>
        <li><strong><Out href="https://news.ycombinator.com/showhn.html">Show HN</Out></strong> on Hacker News. People must be able to try your product right away. Landing pages and signup walls aren’t allowed, and neither is asking friends to upvote.</li>
        <li><strong><Out href="https://www.saashub.com/services/submit">SaaSHub</Out></strong>. It turns away unreleased products and waiting lists. Verify your product and name your competitors, or you go to the bottom of the queue.</li>
        <li><strong><Out href="https://help.producthunt.com/en/articles/17834537-4-build-your-product-page">Product Hunt</Out></strong>. You can schedule a launch up to 30 days ahead. Many visitors there are founders too, so it suits you best if founders are your customers.</li>
      </ul>

      <h2 id="startupbar">After launch day: StartupBar</h2>
      <p>A listing usually gives you one good day. Then newer launches push you down the page, and people stop finding you. StartupBar is for the days after that.</p>
      <p>It doesn’t wait for people to visit a directory. It shows your startup <strong>on other founders’ websites</strong>, in a thin bar that visitors see while they’re already there.</p>
      <HowStartupBarHelps />

      <h2 id="paid">No longer free</h2>
      <p><strong><Out href="https://betalist.com/faq">BetaList</Out></strong> still appears on many free lists, but its own FAQ says all submissions are paid. You get your money back if they don’t pick you.</p>
      <p>Be careful with services that send your site to thousands of directories for a few dollars. Google counts links made mainly to push rankings as <Out href="https://developers.google.com/search/docs/essentials/spam-policies">link spam</Out>.</p>

      <h2 id="order">Which to do first</h2>
      <ol>
        <li><strong>Today:</strong> DevHunt if you make a developer tool, then TinyLaunch and Launching Next.</li>
        <li><strong>Also today:</strong> join StartupBar, then get in line at Uneed and Startup Stash. The bar can be working while you wait for those two.</li>
        <li><strong>This week:</strong> SaaSHub and AlternativeTo. People go there to compare tools, so a good page can keep helping you.</li>
        <li><strong>When your product is solid:</strong> Show HN and Product Hunt. You want to be around all day to answer people.</li>
      </ol>

      <h2 id="prepare">What to prepare</h2>
      <p>Write these once, keep them in a note, and each form becomes mostly copy and paste:</p>
      <ul>
        <li>Your name and one line that says what it does, in plain words</li>
        <li>A longer description of three or four sentences</li>
        <li>A square logo and two or three real screenshots</li>
        <li>Your price, your category and two products like yours</li>
      </ul>
      <p>Change the longer description a little for each site. It reads better than the same text everywhere.</p>

      <h2 id="questions">Common questions</h2>
      <Questions items={questions} />
      <p>Want more than listings? Read <Link to="/blog/$slug" params={{ slug: "get-website-traffic-without-social-media" }}>how to get traffic without social media</Link>.</p>
      <p className="blog-note">These rules and prices change often. If one is out of date, write to <a href="mailto:hello@startupbar.co">hello@startupbar.co</a> and I’ll fix it.</p>
    </>
  );
}
