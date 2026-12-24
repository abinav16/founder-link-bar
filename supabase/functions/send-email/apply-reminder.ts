import { shell } from "./template.ts";

export const REMINDER_TEMPLATE = "apply-reminder";
/** The picker offers 1 to 23 hours, then 1 to 7 days. */
export const MAX_REMINDER_HOURS = 7 * 24;

export function reminderHours(value: unknown): number | null {
  const n = Number(value);
  return typeof value === "number" && Number.isInteger(n) && n >= 1 && n <= MAX_REMINDER_HOURS ? n : null;
}

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
const p = (text: string) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.7;">${text}</p>`;

/** Their startup in the bar, on top of someone else's page. Plain HTML, so it shows even when pictures are blocked. */
function barPreview(name: string, desc: string) {
  const line = (width: string, color: string) => `<div style="width:${width};height:9px;margin:0 0 11px;border-radius:9px;background:${color};font-size:0;line-height:0;">&nbsp;</div>`;
  const pill = (text: string, size: number, pad: string) => `<span style="display:inline-block;padding:${pad};border-radius:99px;background:#111111;color:#ffffff;font-size:${size}px;font-weight:700;line-height:1.3;white-space:nowrap;">${text}</span>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px;border:1px solid #e5e5e5;border-collapse:separate;border-radius:18px;background:#ffffff;">
    <tr>
      <td width="1" style="padding:11px 0 11px 14px;border-bottom:1px solid #e5e5e5;">${pill("STARTUPBAR", 9, "4px 9px")}</td>
      <td style="padding:11px 12px;border-bottom:1px solid #e5e5e5;font-size:13.5px;line-height:1.45;color:#666666;"><strong style="color:#111111;">${escapeHtml(name)}</strong>${desc ? `&nbsp; ${escapeHtml(desc)}` : ""}</td>
      <td width="1" align="right" style="padding:11px 12px 11px 0;border-bottom:1px solid #e5e5e5;">${pill("Try free", 11.5, "6px 12px")}</td>
    </tr>
    <tr><td colspan="3" style="padding:24px 22px 13px;">${line("46%", "#d9dce0")}${line("88%", "#eceef0")}${line("70%", "#eceef0")}</td></tr>
  </table>
  <p style="margin:0 0 32px;font-size:13px;line-height:1.6;color:#666666;">${escapeHtml(name)} in the bar, on another founder’s site.</p>`;
}

/** The one email someone asks for on Apply. It is never followed by another. */
export function applyReminderEmail(o: { name: string; desc: string; resumeUrl: string }) {
  const name = escapeHtml(o.name);
  return {
    subject: `Your reminder about ${o.name}`,
    html: shell({
      topHtml: barPreview(o.name, o.desc),
      heading: "Here’s the reminder you asked for.",
      bodyHtml: `
        ${p(`You started adding <strong>${name}</strong> to StartupBar and asked me to remind you later. So here I am.`)}
        ${p("Everything you typed is still filled in. Sign in, check it looks right, and send it over whenever it suits you.")}
        <p style="margin:24px 0;"><a href="${escapeHtml(o.resumeUrl)}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:99px;">Pick up where I left off</a></p>
        ${p("If you’ve changed your mind, no hard feelings. This is the only reminder I’ll send.")}
        <p style="margin:0;font-size:13px;line-height:1.7;color:#666666;">Didn’t ask for this? Someone may have typed your address by mistake, and you can ignore it.</p>`,
    }),
  };
}

type Row = { id: string; message_id: string | null; metadata: { send_at?: string } | null };

/** Calls off reminders that haven't gone out yet: they picked a new time, or finished applying. */
// deno-lint-ignore no-explicit-any
export async function cancelReminders(admin: any, resendKey: string, email: string, now = Date.now()) {
  const { data } = await admin.from("email_send_log").select("id, message_id, metadata")
    .eq("template_name", REMINDER_TEMPLATE).eq("recipient_email", email).eq("status", "sent");
  for (const row of (data as Row[] | null) ?? []) {
    if (!row.message_id || !(Date.parse(row.metadata?.send_at ?? "") > now)) continue;
    const res = await fetch(`https://api.resend.com/emails/${row.message_id}/cancel`, { method: "POST", headers: { Authorization: `Bearer ${resendKey}` } });
    if (res.ok) await admin.from("email_send_log").update({ status: "suppressed", error_message: "Called off before sending" }).eq("id", row.id);
  }
}
