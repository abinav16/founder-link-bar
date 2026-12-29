import { Link } from "@tanstack/react-router";
import { SITE_VISITS, type FullPost } from "@/lib/blog";
import { HowStartupBarHelps, Out, Questions, ShortAnswer } from "./parts";

export function TrafficWithoutSocial({ questions }: Pick<FullPost, "questions">) {
  return (
    <>
      <p>I tried Instagram, X, YouTube and Reddit. I kept posting, and very few people came. A post is gone in a day, but a spot on another founder’s website keeps working. StartupBar gives you that spot.</p>
      <ShortAnswer>
        <p>Go where people already are. Put your startup on other founders’ sites with StartupBar, answer questions people type into Google, and get listed where they compare tools. All three keep working on days you don’t post.</p>
      </ShortAnswer>

      <h2 id="numbers">What posting did for us</h2>
      <p>These are visits to startupbar.co in the 30 days before 29 December 2026:</p>
      <figure className="blog-bars">
        {SITE_VISITS.map(([name, n]) => (
          <div key={name}><span>{name}</span><i style={{ width: `${(n / SITE_VISITS[0][1]) * 100}%` }} aria-hidden="true" /><b>{n}</b></div>
        ))}
        <figcaption>Instagram and YouTube brought fewer than 8 visits each. Most of our other visits arrive without saying where they came from, so the real numbers are probably higher.</figcaption>
      </figure>
      <p>We hadn’t written a single article, and Google still brought more people than X. You need something that works on the days you don’t post.</p>

      <h2 id="startupbar">How StartupBar solves this</h2>
      <p>Every small startup has a few visitors and wants more. Alone, each of us is hard to find. StartupBar joins those sites together: <strong>you show other startups to your visitors, and they show yours to theirs.</strong></p>
      <p>You set it up once. There’s nothing to post, no followers to build and no ads to pay for.</p>
      <HowStartupBarHelps />

      <h2 id="ways">Five more ways</h2>
      <p>StartupBar works best next to these. The more people visit your site, the more often we show your startup elsewhere.</p>
      <h3>1. Answer one real question per page</h3>
      <p>Type the start of a question into Google and look at what it suggests. Those are things people really search for. Pick one you can answer from experience, and answer it in the first few lines.</p>
      <p><strong>How long:</strong> Google says some changes show in hours and others take <Out href="https://developers.google.com/search/docs/fundamentals/seo-starter-guide">several months</Out>.</p>

      <h3>2. Make sure Google can see you</h3>
      <p>Add your site to Google Search Console, send your sitemap, and ask it to look at your most important pages. It’s free. Google says a visit can take <Out href="https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl">a few days to a few weeks</Out>, and asking again doesn’t make it faster.</p>

      <h3>3. Get listed where people compare tools</h3>
      <p>Someone reading a list of tools is much closer to trying one than someone scrolling a feed. We checked which sites are still free in <Link to="/blog/$slug" params={{ slug: "free-startup-listing-sites" }}>free startup listing sites</Link>.</p>
      <p><strong>How long:</strong> an afternoon to submit, then days or weeks for the reviews.</p>

      <h3>4. Build one small free tool</h3>
      <p>A calculator, a checker or a template that does one job. People search for these by name, and they’re easier to share than an article. Keep it close to what you sell, or you’ll get visitors who never need you.</p>

      <h3>5. Ask the people who already like you</h3>
      <p>Your happiest users know others with the same problem. Put a simple “know someone who needs this?” link where they’ve just finished something useful. It costs nothing, and people trust a friend more than a post.</p>

      <h2 id="skip">What I would skip</h2>
      <ul>
        <li><strong>Buying cheap traffic.</strong> Much of it can be bots. The number goes up and nobody signs up.</li>
        <li><strong>Trading links only for Google.</strong> Google lists too many link swaps as <Out href="https://developers.google.com/search/docs/essentials/spam-policies">spam</Out>. Link to a site because your reader needs it.</li>
        <li><strong>Publishing 50 quick AI articles.</strong> Making lots of pages that add nothing new is on the same list.</li>
        <li><strong>Cold emails to strangers.</strong> I get plenty of them. They land in spam, and I don’t read them.</li>
      </ul>

      <h2 id="month">A simple first month</h2>
      <ol>
        <li><strong>Week 1:</strong> add the StartupBar line to your site, set up Search Console, and submit to three listing sites.</li>
        <li><strong>Week 2:</strong> write one article that answers one question you know well.</li>
        <li><strong>Week 3:</strong> add the “know someone?” link, and check your clicks in the StartupBar dashboard.</li>
        <li><strong>Week 4:</strong> write a second article, then check which pages Google has started to show.</li>
      </ol>
      <p>The numbers will look small at first. Ours do too. I’ll update this page as I learn what works for us.</p>

      <h2 id="questions">Common questions</h2>
      <Questions items={questions} />
    </>
  );
}
