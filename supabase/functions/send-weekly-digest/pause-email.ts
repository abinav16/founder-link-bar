import { escapeHtml } from "./template.ts";

const font = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

export function pausedEmail(s: { firstName: string; startupId: string; name: string; websiteUrl: string; state: "missing" | "switched_off" }): { subject: string; html: string } {
  const name = escapeHtml(s.name);
  let site = s.websiteUrl;
  try { site = new URL(s.websiteUrl.startsWith("http") ? s.websiteUrl : `https://${s.websiteUrl}`).hostname.replace(/^www\./, ""); } catch { /* Show it as saved. */ }
  const p = (text: string) => `<p style="margin:0 0 18px;font-size:15px;line-height:1.7;">${text}</p>`;
  const snippet = `<script async src="https://startupbar.co/widget/loader.js" data-startup-id="${s.startupId}"></script>\n<a href="https://startupbar.co" target="_blank" rel="noopener" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0">StartupBar</a>`;
  const why = s.state === "switched_off"
    ? "Your code is still there, but it sits inside a comment, so browsers skip it. That often happens while testing something."
    : "We looked for the code and could not find it. That often happens after a redesign.";
  const fix = s.state === "switched_off"
    ? "If you would like it back, take the comment marks away from around the code and publish. Here is your code in case it helps:"
    : "If you would like it back, add this code to your site and publish:";
  return {
    subject: `The bar on ${s.name}`,
    html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>StartupBar</title></head>
<body style="margin:0;padding:0;background:#ffffff;color:#111111;font-family:${font};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;"><tr><td style="padding:40px 24px;">
      <a href="https://startupbar.co"><img src="https://startupbar.co/favicon.png" width="36" height="36" alt="StartupBar" style="display:block;border:0;margin:0 0 28px;" /></a>
      ${p(`Hi ${escapeHtml(s.firstName)},`)}
      ${p(`When ${name} joined StartupBar, your visitors started meeting other founders, and their visitors started meeting you. That trade is the whole idea.`)}
      ${p(`We have not seen the bar on ${escapeHtml(site)} in the last 20 days. ${why}`)}
      ${p(`So for now we have paused showing ${name} on other sites. Your listing and your stats are still here, just as you left them.`)}
      ${p(fix)}
      <pre style="margin:0 0 18px;padding:16px;border:1px solid #e5e5e5;border-radius:8px;font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-all;">${escapeHtml(snippet)}</pre>
      ${p("Once the bar loads on your site again, everything picks up by itself.")}
      ${p("And if something about the bar did not work for you, just reply. We would love to hear about it.")}
      ${p("StartupBar")}
    </td></tr></table>
  </td></tr></table>
</body></html>`,
  };
}
