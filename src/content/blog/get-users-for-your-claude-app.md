Claude can build a whole product from a conversation. The trouble starts when you share it, because a page inside Claude isn’t really your website yet.

> If your app still lives at a claude.ai link, move it to your own address first. Then connect StartupBar to Claude, and you can apply, add the bar and check your traffic without leaving the chat.

## home | Is it a page in Claude, or your own site?

An artifact is good for showing a friend. It’s a poor home for a startup.

| | Artifact on claude.ai | Your own site |
| Address | A claude.ai link | yourapp.com |
| Who can open it | Only you, until you share it | Everyone |
| Scripts from other services | [Mostly blocked](https://code.claude.com/docs/en/artifacts.md) | Your choice |
|* StartupBar | Doesn’t work | Works |

Analytics, payment and chat tools often need a script of their own, so this affects much more than StartupBar. Move before you invite people.

[[prompt claude | Turn this into a real website I can host on my own domain. Keep the design exactly as it is. Give every page a clear title and description, make it work on a phone, and add a sitemap. Then explain, one step at a time, how I put it online and connect my domain.]]

## opus | Use Opus for judgement, not only code

[Claude Opus 5.6](https://claude.com/changelog/claude-opus-5-6-and-sonnet-5-6) came out in December 2026, and paid plans can use it. It will happily write more features. Ask it for something harder: to disagree with you.

[[prompt claude | You are a busy founder who has never heard of my product. Here is my home page. Tell me the exact moment you would close the tab, and why. Then give me three different first sentences that would have kept you reading. Be direct.]]

Do this before you look for visitors. A clearer first sentence helps everyone who arrives after it.

## startupbar | Run StartupBar from inside Claude

StartupBar is in Claude’s connector directory. Once it’s connected, Claude can work with your listing directly.

1. In Claude, open the connector directory, search for **StartupBar** and connect it.
2. Say: “Submit my startup to StartupBar.” Claude asks for what it needs and gives you your line of code.
3. In Claude Code, ask it to add that line inside the head of every page, then deploy.
4. After approval, ask “How is my startup doing this week?” any time you like.

[[how]]

Payments never happen in the chat, and nothing is removed without you confirming it on our website.

## talk | Tell people how you built it

“I made this with Claude” isn’t interesting by itself any more. What you learned is. Write down one thing that went wrong, how you noticed, and what you changed. Post it where people have the same problem, and link to the product once, at the end.

Then keep going with [free marketing ideas you can do in ten minutes](/blog/free-marketing-ideas-for-startups).

## questions | Common questions

Q: How do I get users for an app I made with Claude?
A: Put it on your own address first, make the home page clear, then join StartupBar so other founders’ sites show it. Listing sites and useful pages help over the following weeks.
Q: Can I add StartupBar to a Claude artifact?
A: No. Pages on claude.ai only run scripts from a short list of hosts, and ours isn’t one of them. It works as soon as the same page is on your own site.
Q: Can Claude submit my startup to StartupBar?
A: Yes, through the StartupBar connector. Claude prepares the application and gives you the code. A person still reviews every startup.
Q: Do I need Claude Opus for this?
A: No. Any Claude model can add the code. Opus is useful for harder work, like a tough review of your home page.
