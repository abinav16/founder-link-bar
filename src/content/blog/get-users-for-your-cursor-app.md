You built it in Cursor, so you own the code and you can change anything. It also means nobody set up the boring parts for you. Here’s what to do between “it runs on my computer” and “someone I don’t know signed up”.

> Put the app on a real address, let the agent test your sign up like a stranger would, and give each problem you solve its own page. Then add StartupBar with one prompt, so other founders’ sites send you visitors while search catches up.

## rename | Cursor is now called Grok Build

The Cursor app was [renamed Grok Build](https://the-decoder.com/spacexsi-absorbs-cursor-into-grok-build-retiring-the-brand-it-bought-for-60-billion-in-august/) on 30 November 2026, after SpaceX bought the company. If you still say Cursor, so do most people. Everything here works the same in both.

## stranger | Let the agent be your first stranger

You know where every button is. Your visitors don’t. The agent can [open your app in a browser](https://docs.grok.com/build/agents-window/agent/tools/browser.md), click through it and read the errors, so use it before a person has to.

[[prompt cursor | Open the live site in the browser as someone who has never seen it. Read only the home page and tell me what you think this product does. Then sign up with a test account. List every place where you had to guess, wait, or saw an error. Don’t fix anything yet.]]

Read the first answer carefully. If the agent can’t say what the product does, a visitor won’t be able to either.

## missing | What’s often missing from a hand built app

App builders add some of this for you. In your own project, you have to ask for it.

- **A title and description on every page**, not the name of the template.
- **A sitemap**, and a robots file that doesn’t block everything.
- **Pages that arrive with their text already in them.** If a page is empty until the scripts run, some search engines and AI tools see nothing.
- **A link preview image**, so a shared link isn’t a grey box.

Ask for them in [plan mode](https://docs.grok.com/build/agents-window/agent/plan-mode.md) first. Press Shift and Tab, read the plan, then let it build.

## startupbar | Add one line that brings visitors

You already have a place where shared code goes, so StartupBar is a very small change: one script inside the head of your main layout. In return, your product appears on other founders’ sites.

[[how]]

| Your project | Where the line goes |
| Next.js | app/layout.tsx, inside the head |
| Astro | Your main Layout.astro, inside the head |
| React with Vite | index.html, inside the head |
| Plain HTML | Inside the head of every page |

Apply, choose **AI builder** and press **Copy prompt**. The agent finds the right file. Check the change, commit it, and deploy.

~ Does your site use a Content Security Policy? Allow scripts and frames from startupbar.co, or the browser will block the bar.

## page | Give one problem one page

You can build a page in ten minutes, and that’s your real advantage. Take the last question a user asked you and answer it on its own page, with your product as the final step. One good page a week beats forty thin ones made in an evening, which [Google treats as spam](https://developers.google.com/search/docs/essentials/spam-policies).

## questions | Common questions

Q: How do I get users for an app I built with Cursor?
A: Deploy it to a public address, test the sign up as a stranger, add titles and a sitemap, then put it on StartupBar and a few listing sites so people see it before search picks it up.
Q: Is Cursor the same as Grok Build?
A: Yes. The Cursor app was renamed Grok Build on 30 November 2026. Your projects and most features stayed the same.
Q: Where do I put the StartupBar code?
A: Inside the head of your main layout file, so it loads on every page. The copied prompt tells the agent to find it for you.
Q: Will the bar slow my site down?
A: The script loads in the background, so your page doesn’t wait for it.
