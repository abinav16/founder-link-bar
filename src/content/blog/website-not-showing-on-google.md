You search for your own website and it isn’t there. It’s usually one of a few small things, and you can check them all in about ten minutes.

> Search for site:yourdomain.com. If nothing shows, open Search Console and inspect your homepage. It tells you the reason. The usual ones are a site that’s too new, a “noindex” tag left on by accident, or no links pointing to you.

## check | First, check that it’s really missing

Type **site:yourdomain.com** into Google, with no space. If your pages appear, Google has you, and your problem is ranking. Read [why your website isn’t getting traffic](/blog/why-is-my-website-not-getting-traffic) instead.

If nothing appears, open [Search Console](https://search.google.com/search-console/about), paste your address into the bar at the top, and read what it says.

## reasons | The usual reasons

### 1. It’s too new

Google says to [allow at least a week](https://support.google.com/webmasters/answer/7474347) after sending a sitemap or asking for a page to be added.

### 2. A noindex tag was left on

Many website builders hide a site while you work on it. Look for “hide from search engines” in the settings, or search the page’s code for **noindex**. While it’s there, [Google drops the page](https://developers.google.com/search/docs/crawling-indexing/block-indexing), even if other sites link to it.

### 3. Google isn’t allowed in

Open yourdomain.com/robots.txt. If you see **Disallow: /** under “User-agent: *”, you’re asking Google to stay away from everything.

### 4. No link leads to it

Google [finds most pages through links](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) from pages it already knows. Link to every important page from your homepage, and get your site mentioned somewhere else.

### 5. The page is empty until code runs

Some modern sites send an empty page and fill it in afterwards. Google can read these, but it’s an extra step that can take longer. Links must also be [real links](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics), not buttons that only work when clicked.

## words | What Search Console’s words mean

| It says | In plain words | What to do |
| Discovered, currently not indexed | Google knows the address and hasn’t visited yet | Wait, and link to it from your homepage |
| Crawled, currently not indexed | Google visited and didn’t add it | Make the page more useful than what’s already there |
| Excluded by noindex | You told Google to skip it | Remove the tag |
| Blocked by robots.txt | You told Google not to visit | Change the file |

## startupbar | Don’t wait for Google

Even when everything is right, Google [doesn’t promise to add any site](https://developers.google.com/search/docs/fundamentals/seo-starter-guide). So have a second way for people to reach you. StartupBar doesn’t depend on search at all. It shows your startup on other founders’ websites, to people who are already there.

[[how]]

## questions | Common questions

Q: How long until my website shows up on Google?
A: Google says to allow at least a week after you send a sitemap or ask for a page to be added. New sites can take longer, and it isn’t guaranteed.
Q: Why is my website on Bing but not on Google?
A: They’re separate, and each visits sites on its own schedule. Check Search Console for the reason Google gives.
Q: Can I pay Google to add my site?
A: No. Adding pages to search is free and can’t be bought. Ads are separate and don’t change it.
Q: How can people find me before Google does?
A: Through other websites. StartupBar shows your startup on other founders’ sites, usually within a few days of applying.
