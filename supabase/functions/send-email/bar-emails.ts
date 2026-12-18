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
  const code = `<script async src="https://startupbar.co/widget/loader.js" data-startup-id="${s.startupId}"></script>\n<a href="https://startupbar.co" target="_blank" rel="noopener" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0">StartupBar</a>`;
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
