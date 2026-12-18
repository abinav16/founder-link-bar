import { escapeHtml } from "./template.ts";

const font = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

export function reminderEmail(s: { firstName: string; startupId: string; name: string; switchedOff: boolean; last: boolean }): { subject: string; html: string } {
  const name = escapeHtml(s.name);
  const p = (text: string) => `<p style="margin:0 0 18px;font-size:15px;line-height:1.7;">${text}</p>`;
  const snippet = `<script async src="https://startupbar.co/widget/loader.js" data-startup-id="${s.startupId}"></script>\n<a href="https://startupbar.co" target="_blank" rel="noopener" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0">StartupBar</a>`;
  const opening = s.last
    ? [
        p(`A little while ago you told us about ${name}, and we are grateful you did. Your application is still here, just as you left it.`),
        p("We know how full a founder's week can be, so this is the last note we will send about it. If now is not the moment, that is completely okay. Your place stays open, and you are welcome whenever you like."),
      ]
    : [
        p(`A few days ago you took a moment to tell us about ${name}. Thank you for that, it means a lot to us. We have kept everything you wrote.`),
        p("Most founders here started the same way: one small bar on their site, and then a first visitor from someone they had never met."),
      ];
  const now = s.switchedOff
    ? "We had a look at your site, and the code is already there. It just sits inside a comment, so browsers skip it. When you are free, please take the comment marks away from around it and publish, and we will get you live in the network. Here is your code in case it helps:"
    : "The only piece left is the bar itself. When you are free, please add this code inside the head of your site and publish, and we will get you live in the network:";
  return {
    subject: s.last ? `Your place for ${s.name} is still open` : `The bar for ${s.name}, whenever you are ready`,
    html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>StartupBar</title></head>
<body style="margin:0;padding:0;background:#ffffff;color:#111111;font-family:${font};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;"><tr><td style="padding:40px 24px;">
      <a href="https://startupbar.co"><img src="https://startupbar.co/favicon.png" width="36" height="36" alt="StartupBar" style="display:block;border:0;margin:0 0 28px;" /></a>
      ${p(`Hi ${escapeHtml(s.firstName)},`)}
      ${opening.join("\n      ")}
      ${p(now)}
      <pre style="margin:0 0 18px;padding:16px;border:1px solid #e5e5e5;border-radius:12px;font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-all;">${escapeHtml(snippet)}</pre>
      <p style="margin:0 0 24px;"><a href="https://startupbar.co/dashboard?startup=${s.startupId}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 26px;border-radius:99px;">Open my dashboard</a></p>
      ${p("There you will also find a ready prompt for AI builders and a note you can pass to a developer. We notice the bar by ourselves once it is there.")}
      ${p("If anything is unclear or did not work, please just reply to this email. We would be glad to help, and we can look at it together.")}
      ${p("Thank you for building with us,<br />Abinav from StartupBar")}
    </td></tr></table>
  </td></tr></table>
</body></html>`,
  };
}
