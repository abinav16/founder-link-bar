const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
const p = (text: string) => `<p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#27272a;">${text}</p>`;
const button = (href: string, label: string) =>
  `<p style="margin:0 0 24px;"><a href="${esc(href)}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 26px;border-radius:99px;">${label}</a></p>`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isStartupId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** Sent right after someone applies. With no bar yet, it carries the code and the way back. */
export function submittedEmail(s: { firstName: string; name: string; startupId: string | null; barFound: boolean }): { subject: string; heading: string; bodyHtml: string } {
  const name = `<strong style="color:#0a0a0a;">${esc(s.name)}</strong>`;
  const hi = p(`Hi ${esc(s.firstName)},`);
  if (s.barFound || !s.startupId) return {
    subject: `We have ${s.name}, thank you`,
    heading: "Your application is in.",
    bodyHtml: [
      hi,
      p(`Thank you for bringing ${name} to StartupBar. Every startup here was added by a founder who wanted to meet a few more people, and now yours is one of them.`),
      p("A real person looks at each application, usually within a day. We will write to you as soon as you are live."),
      p("Until then there is nothing you need to do."),
    ].join(""),
  };
  // Must match installSnippet() in src/lib/install-snippet.ts exactly.
  const code = `<script async src="https://startupbar.co/widget/loader.js" data-startup-id="${s.startupId}"></script>`;
  return {
    subject: `${s.name} is saved. The bar can come later`,
    heading: "Your application is in.",
    bodyHtml: [
      hi,
      p(`Thank you for bringing ${name} to StartupBar. Every startup here was added by a founder who wanted to meet a few more people, and now yours is one of them.`),
      p("We have not seen the bar on your site yet, and that is completely fine. When you are free later, add the code below to your site, and we will get you live in the network."),
      button(`https://startupbar.co/dashboard?startup=${s.startupId}`, "Add the bar to your site"),
      p("That page has a ready prompt for AI builders, the code to paste yourself, and a note you can send to your developer. Here is the code as well:"),
      `<pre style="margin:0 0 18px;padding:16px;border:1px solid #e5e5e5;border-radius:12px;background:#fafafa;font-family:Menlo,Consolas,monospace;font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-all;">${esc(code)}</pre>`,
      p("It goes inside the head of your site. You do not need to tell us when it is done. We notice it by ourselves, take a look at your application, and write to you when you are live."),
      p("And if you get stuck, just reply. We are happy to help."),
    ].join(""),
  };
}

/** The one line reason near the top of every reject email. A table, so Outlook keeps the line on the left. */
export function reasonBlock(html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 26px;"><tr><td width="3" style="width:3px;background:#111111;border-radius:3px;font-size:0;line-height:0;">&nbsp;</td><td style="padding:2px 0 2px 18px;"><p style="margin:0 0 4px;font-size:13px;line-height:1.4;color:#71717a;">Reason</p><p style="margin:0;font-size:18px;line-height:1.4;font-weight:600;color:#0a0a0a;">${html}</p></td></tr></table>`;
}

const REMOVAL_ANSWERS = ["It did not look right on my site", "It did not bring enough visitors", "It got lost in a site update", "Something else"];
const PREMIUM_ANSWERS = ["Yes, a premium feature would make me stay", "No, it would not change my mind"];

/**
 * Sent when a member took the bar off their site. Each answer opens a reply that
 * is already written, so one tap and send is enough. What they got from the
 * network is shown only when they got clicks.
 */
export function codeRemovedEmail(s: { name: string; websiteUrl: string; startupId: string; views?: number; clicks?: number }): { subject: string; heading: string; reasonLine: string; body: string } {
  const strong = (v: string) => `<strong style="color:#0a0a0a;">${esc(v)}</strong>`;
  let site = s.websiteUrl;
  try { site = new URL(/^https?:\/\//i.test(s.websiteUrl) ? s.websiteUrl : `https://${s.websiteUrl}`).hostname.replace(/^www\./, ""); } catch { /* Show it as saved. */ }
  const answer = (label: string) => {
    const href = `mailto:hello@startupbar.co?subject=${encodeURIComponent(`${s.name}: ${label}`)}&body=${encodeURIComponent(`${label}.\n\nA little more, if you like:\n`)}`;
    return `<a href="${esc(href)}" style="display:block;margin:0 0 10px;padding:14px 18px;border:1px solid #d4d4d8;border-radius:12px;color:#0a0a0a;text-decoration:none;font-size:15px;font-weight:600;line-height:1.4;">${label}</a>`;
  };
  const { views = 0, clicks = 0 } = s;
  const results = views > 0 && clicks > 0
    ? ` While it was here, it was shown ${strong(views.toLocaleString("en-US"))} ${views === 1 ? "time" : "times"} and ${strong(clicks.toLocaleString("en-US"))} ${clicks === 1 ? "person" : "people"} clicked through to you.`
    : "";
  return {
    subject: `Can I ask what happened with ${s.name}?`,
    heading: "I would love your feedback.",
    reasonLine: "The bar was removed from your site",
    body: [
      p(`When you added ${strong(s.name)} to StartupBar, other founders started showing it on their sites, and you showed theirs.${results}`),
      p(`I noticed the bar is no longer on ${strong(site)}, so I have taken ${strong(s.name)} out of the network for now. There are no hard feelings at all. I would just love to know, what made you remove it?`),
      `<div style="margin:0 0 20px;">${REMOVAL_ANSWERS.map(answer).join("")}</div>`,
      p("One more thing I am curious about. Would you rather stay if we offered you a premium feature?"),
      `<div style="margin:0 0 20px;">${PREMIUM_ANSWERS.map(answer).join("")}</div>`,
      p("Tap any answer and a reply opens with it already written. If there is a feature you wish we had, tell me there. I read every one myself."),
      p("If it got lost in an update, or you would like the bar at the bottom of your site instead, you can bring it back here. Your details are still saved."),
      button(`https://startupbar.co/apply?resubmit=${encodeURIComponent(s.startupId)}`, `Bring ${esc(s.name)} back`),
    ].join(""),
  };
}

/** To the admin, once, when an applicant's bar is first seen. */
export function readyEmail(s: { name: string; websiteUrl: string }): { subject: string; heading: string; bodyHtml: string } {
  let href = "https://startupbar.co/admin";
  try {
    const u = new URL(/^https?:\/\//i.test(s.websiteUrl) ? s.websiteUrl : `https://${s.websiteUrl}`);
    if (u.protocol === "https:" || u.protocol === "http:") href = u.href;
  } catch { /* Link to admin instead. */ }
  return {
    subject: `Ready to review: ${s.name}`,
    heading: `${s.name} is ready to review.`,
    bodyHtml: [
      p(`The bar is now on <a href="${esc(href)}" style="color:#111111;font-weight:600;">${esc(s.websiteUrl)}</a>, so this application is waiting for you.`),
      button("https://startupbar.co/admin", "Review in admin"),
    ].join(""),
  };
}

/**
 * Sent when a Supporter listing is approved. Supporters show no bar, so this
 * never asks for the code; it says what they get instead. A trial end date is
 * passed only while the free week is still running. From 1 December to
 * 6 January it adds snow and a Christmas card; the layout stays the same.
 */
export function supporterLiveEmail(s: { firstName: string; name: string; startupId: string; slug: string | null; trialEnds: Date | null; now?: Date }): { subject: string; heading: string; bodyHtml: string; topHtml?: string } {
  const festive = isHolidaySeason(s.now ?? new Date());
  const name = `<strong style="color:#0a0a0a;">${esc(s.name)}</strong>`;
  const li = (title: string, text: string) =>
    `<tr><td style="padding:0 0 14px;font-size:15px;line-height:1.6;color:#27272a;"><strong style="color:#0a0a0a;">${title}</strong><br>${text}</td></tr>`;
  const profile = s.slug ? `https://startupbar.co/startup/${encodeURIComponent(s.slug)}` : `https://startupbar.co/dashboard?startup=${s.startupId}`;
  const when = s.trialEnds?.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  return {
    subject: `${s.name} is live, and you are our Supporter`,
    heading: "You're live.",
    topHtml: festive ? snowfall() : undefined,
    bodyHtml: [
      p(`Hi ${esc(s.firstName)},`),
      p(`${name} is now showing across the StartupBar network. Founders put a small bar on their sites to send each other visitors, and from today their visitors can find you too.`),
      p("You chose to support the network instead of showing the bar, and that means a lot to me. Here is what that gives you:"),
      `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 10px;">${[
        li("No bar on your site", "Nothing is shown to your visitors. If an earlier email asked you to add the bar, you can ignore it."),
        li("A top share of the network", "Your startup gets the same share as our biggest free members, plus extra turns in the bar on startupbar.co."),
        li("A Supporter tag", "Your listing is highlighted so people know you back the network."),
        li("Your full listing and dashboard", "Your profile page, plus views and clicks as they come in. These fill in by themselves."),
        li("Your visitor map, if you want it", `Add one small tracking line from <a href="https://startupbar.co/dashboard?startup=${s.startupId}" style="color:#0a0a0a;">your dashboard</a> to see where your visitors come from. It shows nothing on your site and is completely optional.`),
        li("A spot in our weekly email", when
          ? `Once your free week ends and your first year starts, ${esc(s.name)} is featured in our weekly email to founders that same week.`
          : `${esc(s.name)} is featured in our weekly email to founders this week.`),
      ].join("")}</table>`,
      button(profile, "See your listing"),
      when ? p(`Your free week runs until ${when}. If it is not right for you, you can cancel from your account before then and you will not pay anything.`) : "",
      p("And if you ever have a question, just reply. I read every email."),
      festive ? christmasCard(s.name) : "",
    ].join(""),
  };
}

/** 1 December to 6 January, so the greeting never arrives in February. */
export function isHolidaySeason(d: Date): boolean {
  const m = d.getUTCMonth(), day = d.getUTCDate();
  return m === 11 || (m === 0 && day <= 6);
}

const flake = (size: number, color: string) => `<span style="font-size:${size}px;line-height:1;color:${color};">&#10052;</span>`;

/** Rows of soft snowflakes in a fixed grid, so every mail app draws the same snowfall. */
function snowRows(rows: Array<Array<number>>, color: string, cellHeight: number): string {
  return rows.map((row) => `<tr>${row.map((size) => `<td align="center" valign="middle" style="height:${cellHeight}px;">${size ? flake(size, color) : "&nbsp;"}</td>`).join("")}</tr>`).join("");
}

/** Falling snow between the logo line and the heading. */
function snowfall(): string {
  const rows = [
    [11, 0, 0, 16, 0, 0, 9, 0, 0, 14, 0, 0],
    [0, 0, 8, 0, 0, 12, 0, 0, 0, 0, 10, 0],
    [0, 14, 0, 0, 9, 0, 0, 0, 15, 0, 0, 8],
  ];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;margin:-14px 0 14px;">${snowRows(rows, "#c9d6e8", 22)}</table>`;
}

function christmasCard(startup: string): string {
  const top = snowRows([[10, 0, 0, 14, 0, 0, 0, 9, 0, 0, 13, 0], [0, 0, 8, 0, 0, 0, 11, 0, 0, 0, 0, 9]], "#c3d1e6", 18);
  const lights = ["#c8102e", "#1f7a4d", "#e0a400", "#2563eb", "#c8102e", "#1f7a4d", "#e0a400", "#2563eb", "#c8102e"]
    .map((c) => `<td align="center" valign="top" style="height:18px;line-height:0;font-size:0;"><span style="display:inline-block;width:4px;height:4px;background:#52525b;"></span><br><span style="display:inline-block;width:10px;height:13px;border-radius:50%;background:${c};"></span></td>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:26px 0 4px;border:1px solid #e3e9f2;border-radius:18px;background:#f6f9fd;border-collapse:separate;">
<tr><td style="padding:14px 18px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;border-top:2px solid #3f3f46;"><tr>${lights}</tr></table></td></tr>
<tr><td style="padding:2px 14px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;">${top}</table></td></tr>
<tr><td align="center" style="padding:6px 26px 8px;">
<p style="margin:0 0 12px;font-size:44px;line-height:1;">&#127876;</p>
<p style="margin:0 0 10px;font-size:22px;line-height:1.3;font-weight:800;color:#0a0a0a;letter-spacing:-0.3px;">Merry Christmas and a happy new year</p>
<p style="margin:0;font-size:15px;line-height:1.7;color:#52525b;">Thank you for making this Christmas a special one for us. I hope the new year brings ${esc(startup)} lots of new customers.</p>
<p style="margin:18px 0 0;"><span style="display:inline-block;background:#0a0a0a;color:#ffffff;font-size:11px;font-weight:700;letter-spacing:1.2px;padding:6px 13px;border-radius:99px;">FROM ALL OF US AT STARTUPBAR</span></p>
</td></tr>
<tr><td style="padding:4px 14px 12px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;">${snowRows([[0, 9, 0, 0, 0, 12, 0, 0, 8, 0, 0, 0], [13, 0, 0, 8, 0, 0, 0, 10, 0, 0, 14, 0]], "#c3d1e6", 18)}</table></td></tr>
</table>`;
}
