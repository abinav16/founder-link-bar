import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
import { FROM, ADMIN_EMAIL, ownerCopy } from "./delivery.ts";
import { shell } from "./template.ts";
import { MAX_OFFER_USD, offerPrice, priceOfferEmail } from "./price-offer.ts";
import { REMINDER_TEMPLATE, applyReminderEmail, cancelReminders, reminderHours } from "./apply-reminder.ts";
import { codeRemovedEmail, isStartupId, readyEmail, reasonBlock, submittedEmail, supporterLiveEmail } from "./bar-emails.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sendEmail(to: string | string[], subject: string, html: string, copyOwner = true) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to, subject, html, ...(copyOwner ? ownerCopy(to) : {}) }),
  });
  if (!res.ok) throw new Error(await res.text());
}

// Get or create a stable one-click unsubscribe token for an email.
async function getOrCreateUnsubToken(
  supabase: ReturnType<typeof createClient>,
  email: string,
): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const { data: existing } = await supabase
    .from("email_unsubscribe_tokens")
    .select("token")
    .eq("email", normalized)
    .maybeSingle();
  if (existing?.token) return existing.token as string;
  const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  const { data: inserted } = await supabase
    .from("email_unsubscribe_tokens")
    .insert({ email: normalized, token })
    .select("token")
    .maybeSingle();
  if (inserted?.token) return inserted.token as string;
  // Race: another concurrent insert won — re-read.
  const { data: reread } = await supabase
    .from("email_unsubscribe_tokens")
    .select("token")
    .eq("email", normalized)
    .maybeSingle();
  return (reread?.token as string) ?? token;
}

function unsubscribeFooterHtml(url: string) {
  return `<div style="margin-top:24px;padding-top:16px;border-top:1px solid #e4e4e7;font-size:11px;line-height:1.6;color:#a1a1aa;text-align:center;">
    You're getting this because you turned on news from <a href="https://startupbar.co" style="color:#a1a1aa;text-decoration:none;">StartupBar</a>.
    <br>Don't want these updates? <a href="${url}" style="color:#71717a;text-decoration:underline;">Choose your emails or unsubscribe</a>. Important account emails (approvals, warnings) will still be sent.
  </div>`;
}

// deno-lint-ignore no-explicit-any
async function stillWantsNews(supabase: any, address: string): Promise<boolean> {
  const email = address.trim().toLowerCase();
  const [choice, blocked] = await Promise.all([
    supabase.from("email_preferences").select("news").eq("email", email).maybeSingle(),
    supabase.from("suppressed_emails").select("id").eq("email", email).maybeSingle(),
  ]);
  return !choice.error && !blocked.error && !blocked.data && (choice.data as { news?: boolean } | null)?.news === true;
}

// Extra headers for marketing sends → enables Gmail/Apple one-click and
// keeps us on the right side of RFC 8058.
function marketingHeaders(unsubUrl: string) {
  return {
    "List-Unsubscribe": `<${unsubUrl}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

const p = (text: string) =>
  `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#27272a;">${text}</p>`;

const strong = (text: string) => `<strong style="color:#0a0a0a;">${text}</strong>`;

const escapeHtml = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { type, data } = await req.json();
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // ---- Guest "email me my snippet" handoff (no account yet) ----
    // Public on purpose: in-app browsers (Instagram, X) can't sign in easily.
    // Abuse is bounded: fixed template, 3/hour per email, 6/hour per IP,
    // admin never copied, content is only the founder's own form input.
    // "apply-reminder" is the same visitor asking for one email later instead, and
    // "price-offer" is them naming a price, which only ever emails the owner.
    if (type === "save-snippet" || type === "apply-reminder" || type === "price-offer") {
      const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const email = String(data?.email ?? "").trim().toLowerCase();
      const sid = String(data?.startupId ?? "");
      const name = String(data?.name ?? "").trim().slice(0, 80);
      const site = String(data?.url ?? "").trim().slice(0, 200);
      const desc = String(data?.desc ?? "").trim().slice(0, 300);
      const cat = String(data?.category ?? "").slice(0, 40);
      const placement = data?.placement === "bottom" ? "bottom" : "top";
      if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(email)) return json({ error: "Enter a valid email" }, 400);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sid) || !name || !site) return json({ error: "Missing details" }, 400);
      const hours = type === "apply-reminder" ? reminderHours(data?.hours) : null;
      if (type === "apply-reminder" && !hours) return json({ error: "Pick a time first" }, 400);
      const price = type === "price-offer" ? offerPrice(data?.price) : null;
      if (type === "price-offer" && !price) return json({ error: `Enter a price from $1 to $${MAX_OFFER_USD}` }, 400);
      const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
      const ipHash = ip ? Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip)))).map((b) => b.toString(16).padStart(2, "0")).join("") : null;
      const since = new Date(Date.now() - 3600_000).toISOString();
      const { count: byEmail } = await supabase.from("snippet_handoffs").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", since);
      const { count: byIp } = ipHash ? await supabase.from("snippet_handoffs").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since) : { count: 0 };
      if ((byEmail ?? 0) >= 3 || (byIp ?? 0) >= 6) return json({ error: "Too many emails sent. Try again in an hour." }, 429);
      await supabase.from("snippet_handoffs").insert({ email, startup_id: sid, name, website_url: site, ip_hash: ipHash });

      const q = new URLSearchParams({ resume: "1", sid, name, url: site, desc, cat, placement });
      if (price) {
        const mail = priceOfferEmail({ name, site, email, price });
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: FROM, to: ADMIN_EMAIL, reply_to: email, subject: mail.subject, html: mail.html }),
        });
        if (!res.ok) console.error("price offer failed", res.status);
        return res.ok ? json({ ok: true }) : json({ error: "That didn't send. Please try again." }, 502);
      }
      if (hours) {
        // Unsubscribed and bounced addresses stay untouched, even when asked here.
        const { data: blocked, error: blockedError } = await supabase.from("suppressed_emails").select("id").eq("email", email).maybeSingle();
        if (blockedError || blocked) return json({ error: "We can't email this address. Try another one." }, 400);
        await cancelReminders(supabase, RESEND_API_KEY, email);
        q.set("step", "1");
        const sendAt = new Date(Date.now() + hours * 3600_000).toISOString();
        const mail = applyReminderEmail({ name, desc, resumeUrl: `https://startupbar.co/apply?${q.toString()}` });
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: FROM, to: email, subject: mail.subject, html: mail.html, scheduled_at: sendAt, ...ownerCopy(email) }),
        });
        const body = await res.json().catch(() => null);
        await supabase.from("email_send_log").insert({
          template_name: REMINDER_TEMPLATE, recipient_email: email, status: res.ok ? "sent" : "failed", message_id: res.ok ? body?.id ?? null : null,
          error_message: res.ok ? null : `Resend ${res.status}`, metadata: { startup_id: sid, website_url: site, send_at: sendAt },
        });
        return res.ok ? json({ ok: true, sendAt }) : json({ error: "That didn't save. Please try again." }, 502);
      }
      const resumeUrl = `https://startupbar.co/apply?${q.toString()}`;
      // Must match the snippet shown on /apply Step 2 exactly.
      const script = `<script async src="https://startupbar.co/widget/loader.js" data-startup-id="${sid}"></script>`;
      const pre = "background:#f5f5f5;border:1px solid #e5e5e5;border-radius:8px;padding:14px;font-family:Menlo,Consolas,monospace;font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-all;margin:0 0 20px;";
      const prompt = `Add this snippet to every page of my site exactly as written, inside the <head>:\n${script}\nThe widget is a 36px bar pinned to the ${placement} of the page and handles its own spacing. Do not change anything else.`;
      const bodyHtml = `
        <p style="margin:0 0 16px;font-size:15px;line-height:1.7;">Here's everything you need to put <strong>${escapeHtml(name)}</strong> on StartupBar. Open this on your laptop when you're at your code editor.</p>
        <p style="margin:0 0 8px;font-size:14px;font-weight:600;">1. Paste this in the &lt;head&gt; of ${escapeHtml(site)}</p>
        <pre style="${pre}">${escapeHtml(script)}</pre>
        <p style="margin:0 0 8px;font-size:14px;font-weight:600;">Using an AI builder? Give it this prompt</p>
        <pre style="${pre}">${escapeHtml(prompt)}</pre>
        <p style="margin:0 0 20px;font-size:14px;font-weight:600;">2. Finish your application (your details are saved)</p>
        <a href="${escapeHtml(resumeUrl)}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:8px;">Continue my application →</a>
        <p style="margin:20px 0 0;font-size:13px;line-height:1.7;color:#666666;">You'll sign in with Google or email in one step, then we check the script and you're done. Didn't ask for this? Just ignore it.</p>`;
      await sendEmail(email, `Your StartupBar snippet for ${name}`, shell({ heading: "Finish on desktop in 30 seconds.", bodyHtml }), false);
      return json({ ok: true });
    }

    // ---- An applicant's bar was seen: tell the admin, once ----
    // Public on purpose: the bar reports in from visitors' browsers. Nothing in
    // the request is trusted. It only ever mails the admin, only for a pending
    // startup, and at most once a week for each one.
    if (type === "bar-found") {
      const reply = (b: unknown) => new Response(JSON.stringify(b), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const id = data?.startupId;
      if (!isStartupId(id)) return reply({ ok: true, skipped: "invalid" });
      const { data: s } = await supabase.from("startups").select("id, name, website_url, status, user_id, widget_last_heartbeat_at").eq("id", id).maybeSingle();
      if (!s || s.status !== "pending") return reply({ ok: true, skipped: "not-pending" });
      if (!s.widget_last_heartbeat_at) {
        // No report from the bar yet, so only the owner, whose dashboard just checked the site, may say so.
        const bearer = (req.headers.get("Authorization") ?? "").replace("Bearer ", "").trim();
        const { data: who } = await supabase.auth.getUser(bearer);
        if (!who?.user || who.user.id !== s.user_id) return reply({ ok: true, skipped: "not-seen" });
      }
      const weekAgo = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
      const { data: told, error: logError } = await supabase.from("email_send_log").select("id")
        .eq("template_name", "bar-found").in("status", ["pending", "sent"]).contains("metadata", { startup_id: id }).gte("created_at", weekAgo).limit(1);
      if (logError || told?.length) return reply({ ok: true, skipped: "already-told" });
      const { data: row } = await supabase.from("email_send_log")
        .insert({ template_name: "bar-found", recipient_email: ADMIN_EMAIL, status: "pending", metadata: { startup_id: id } }).select("id").maybeSingle();
      const mail = readyEmail({ name: s.name, websiteUrl: s.website_url });
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": `bar-found/${id}/${new Date().toISOString().slice(0, 10)}` },
        body: JSON.stringify({ from: FROM, to: ADMIN_EMAIL, subject: mail.subject, html: shell({ heading: mail.heading, bodyHtml: mail.bodyHtml, signoff: "StartupBar" }) }),
      });
      if (row?.id) await supabase.from("email_send_log").update({ status: res.ok ? "sent" : "failed", error_message: res.ok ? null : `Resend ${res.status}` }).eq("id", row.id);
      return reply({ ok: res.ok });
    }

    // Require an authenticated caller for every email type. Prevents anyone on
    // the internet from spamming arbitrary addresses or triggering misleading
    // "official" founder emails by POSTing directly to this function.
    const authHeaderTop = req.headers.get("Authorization") ?? "";
    const bearerTop = authHeaderTop.replace("Bearer ", "").trim();
    if (!bearerTop) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: callerData, error: callerErr } = await supabase.auth.getUser(bearerTop);
    if (callerErr || !callerData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const caller = callerData.user;
    const callerEmail = (caller.email ?? "").toLowerCase();
    const isAdmin = callerEmail === ADMIN_EMAIL.toLowerCase();

    // Founder-targeted moderation types must only be triggered by the admin.
    const adminOnlyTypes = new Set([
      "startup-approved",
      "startup-rejected",
      "startup-warning",
      "startup-removed-no-widget",
    ]);
    if (adminOnlyTypes.has(type) && !isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let subject = "";
    let html = "";
    let to: string | string[] = "";


    // ---- Admin broadcast: custom subject + body to a recipient segment ----
    if (type === "admin-broadcast" || type === "admin-broadcast-preview" || type === "admin-broadcast-recipients" || type === "admin-unsub-reasons") {
      // Verify caller is admin
      const authHeader = req.headers.get("Authorization") ?? "";
      const token = authHeader.replace("Bearer ", "").trim();
      if (!token) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const { data: userData, error: userErr } = await supabase.auth.getUser(token);
      if (userErr || userData.user?.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const segment: string = data?.segment ?? "all";

      // How many accounts were dropped for compliance reasons on the last
      // getRecipients() run (deleted, suspended, unverified address).
      let ineligibleCount = 0;
      // In this segment, but never turned on "News from StartupBar".
      let notOptedInCount = 0;

      // Compute recipients per segment
      async function getRecipients(): Promise<{ email: string; name: string; userId: string }[]> {
        const perPage = 1000;
        let page = 1;
        const users: { id: string; email: string; name: string }[] = [];
        ineligibleCount = 0;
        // paginate up to 5000 users
        for (let i = 0; i < 5; i++) {
          const { data: u, error } = await supabase.auth.admin.listUsers({ page, perPage });
          if (error) throw error;
          const list = u?.users ?? [];
          for (const usr of list) {
            if (!usr.email) continue;
            const anyUser = usr as unknown as {
              deleted_at?: string | null;
              banned_until?: string | null;
              email_confirmed_at?: string | null;
              confirmed_at?: string | null;
              is_anonymous?: boolean;
            };
            // Never mail deleted, suspended, anonymous, or unverified accounts.
            const bannedUntil = anyUser.banned_until ? new Date(anyUser.banned_until).getTime() : 0;
            const confirmed = anyUser.email_confirmed_at ?? anyUser.confirmed_at ?? null;
            if (
              anyUser.deleted_at ||
              anyUser.is_anonymous ||
              (bannedUntil && bannedUntil > Date.now()) ||
              !confirmed
            ) {
              ineligibleCount += 1;
              continue;
            }
            users.push({ id: usr.id, email: usr.email, name: (usr.user_metadata?.full_name as string | undefined) ?? "" });
          }
          if (list.length < perPage) break;
          page += 1;
        }

        const { data: startups } = await supabase.from("startups").select("user_id,status");

        // Founders who reached step 2 of apply ("install the script") — the
        // audience that got all the way to the install wall and stopped.
        const reachedStep2 = new Set<string>();
        if (segment === "step2_no_startup") {
          const { data: ev } = await supabase
            .from("application_events")
            .select("applicant_user_id,metadata")
            .eq("event_type", "apply_step")
            .not("applicant_user_id", "is", null)
            .limit(5000);
          for (const e of (ev as { applicant_user_id: string; metadata: any }[] | null) ?? []) {
            if (Number(e?.metadata?.step ?? 0) >= 2) reachedStep2.add(e.applicant_user_id);
          }
        }
        const byUser = new Map<string, string[]>();
        for (const s of (startups as { user_id: string; status: string }[] | null) ?? []) {
          const arr = byUser.get(s.user_id) ?? [];
          arr.push(s.status);
          byUser.set(s.user_id, arr);
        }

        // Load unsubscribe suppressions once and drop those recipients.
        const { data: sup, error: supError } = await supabase.from("suppressed_emails").select("email");
        if (supError) throw supError;
        const suppressedSet = new Set((sup ?? []).map((r: any) => String(r.email).toLowerCase()));

        // Broadcasts are opt in. If we cannot read who said yes, nobody gets one.
        const { data: yes, error: yesError } = await supabase.from("email_preferences").select("email").eq("news", true);
        if (yesError) throw yesError;
        const optedIn = new Set((yes ?? []).map((r: any) => String(r.email).toLowerCase()));

        const inSegment = users
          .filter((u) => {
            const statuses = byUser.get(u.id) ?? [];
            switch (segment) {
              case "all": return true;
              case "no_startup": return statuses.length === 0;
              case "step2_no_startup": return statuses.length === 0 && reachedStep2.has(u.id);
              case "has_startup": return statuses.length > 0;
              case "approved_only": return statuses.includes("approved");
              case "pending_only": return statuses.includes("pending") && !statuses.includes("approved");
              case "rejected_only": return statuses.length > 0 && statuses.every((s) => s === "rejected");
              default: return false;
            }
          })
          .filter((u) => !suppressedSet.has(u.email.toLowerCase()));
        const willing = inSegment.filter((u) => optedIn.has(u.email.toLowerCase()));
        notOptedInCount = inSegment.length - willing.length;
        return willing
          .map((u) => ({ email: u.email, name: u.name, userId: u.id }))
          // Stable order so "batch 2" means the same people tomorrow as today.
          .sort((a, b) => a.email.toLowerCase().localeCompare(b.email.toLowerCase()));
      }

      // Daily-limit batching: the admin picks a batch size (default 80) and a
      // 1-based batch number; 0 means "everyone".
      const batchSize = Math.max(0, Math.min(1000, Number(data?.batchSize ?? 0) || 0));
      const batchIndex = Math.max(1, Number(data?.batchIndex ?? 1) || 1);
      function sliceBatch<T>(list: T[]): T[] {
        if (!batchSize) return list;
        const start = (batchIndex - 1) * batchSize;
        return list.slice(start, start + batchSize);
      }

      // Recipient counts (post-suppression) plus a raw pre-suppression total
      // so admins see how many are opted-out for this segment.
      async function suppressionBreakdown(): Promise<{ total: number; unsubscribe: number; bounce: number; complaint: number }> {
        const { data } = await supabase.from("suppressed_emails").select("reason");
        const rows = (data ?? []) as { reason: string }[];
        const by = (r: string) => rows.filter((x) => x.reason === r).length;
        return { total: rows.length, unsubscribe: by("unsubscribe"), bounce: by("bounce"), complaint: by("complaint") };
      }

      // Markdown-lite → HTML (safe)
      function renderBody(md: string): string {
        const escaped = md.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        // links [text](url) — url must be http(s)
        let s = escaped.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" style="color:#0a0a0a;text-decoration:underline;">$1</a>');
        // bold **text**
        s = s.replace(/\*\*([^*]+)\*\*/g, '<strong style="color:#0a0a0a;">$1</strong>');
        // split into blocks by blank lines
        const blocks = s.split(/\n\s*\n/);
        return blocks.map((block) => {
          const lines = block.split(/\n/);
          if (lines.every((l) => l.trim().startsWith("- "))) {
            const items = lines.map((l) => `<li style="margin:0 0 6px 0;">${l.replace(/^\s*-\s+/, "")}</li>`).join("");
            return `<ul style="margin:0 0 16px 20px;padding:0;font-size:15px;line-height:1.6;color:#27272a;">${items}</ul>`;
          }
          return `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#27272a;">${lines.join("<br>")}</p>`;
        }).join("");
      }

      // Recipients-only lookup for UI count
      if (type === "admin-broadcast-recipients") {
        const list = await getRecipients();
        const sup = await suppressionBreakdown();
        const batch = sliceBatch(list);
        return new Response(JSON.stringify({
          count: batch.length,
          total: list.length,
          batchSize,
          batchIndex,
          batches: batchSize ? Math.max(1, Math.ceil(list.length / batchSize)) : 1,
          unsubscribed: sup.total,
          optedOut: sup.unsubscribe,
          bounced: sup.bounce,
          complained: sup.complaint,
          ineligible: ineligibleCount,
          notOptedIn: notOptedInCount,
          sample: batch.slice(0, 5).map((r) => r.email),
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Aggregate unsubscribe reasons for admin analytics
      if (type === "admin-unsub-reasons") {
        const { data: rows } = await supabase
          .from("suppressed_emails")
          .select("email,reason,metadata,created_at")
          .eq("reason", "unsubscribe")
          .order("created_at", { ascending: false });
        const list = (rows ?? []) as Array<{ email: string; metadata: any; created_at: string }>;
        const counts: Record<string, number> = {};
        const recent: Array<{ email: string; reason: string; details: string | null; at: string }> = [];
        for (const r of list) {
          const code = (r.metadata?.reason_code as string) ?? "unspecified";
          counts[code] = (counts[code] ?? 0) + 1;
          if (recent.length < 25) {
            recent.push({
              email: r.email,
              reason: code,
              details: (r.metadata?.details as string) ?? null,
              at: r.created_at,
            });
          }
        }
        return new Response(JSON.stringify({ total: list.length, counts, recent }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }


      const subjectIn: string = (data?.subject ?? "").toString().trim();
      const headlineIn: string = (data?.headline ?? subjectIn).toString().trim();
      const bodyIn: string = (data?.bodyMarkdown ?? "").toString();
      if (!subjectIn || !bodyIn.trim()) {
        return new Response(JSON.stringify({ error: "Missing subject or body" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const bodyHtml = renderBody(bodyIn);
      // Preview uses a dummy token so the footer renders in the composer.
      const previewHtml = shell({
        heading: headlineIn || subjectIn,
        bodyHtml: bodyHtml + unsubscribeFooterHtml("https://startupbar.co/u/preview"),
      });

      // Preview render — return HTML for the panel
      if (type === "admin-broadcast-preview") {
        return new Response(JSON.stringify({ html: previewHtml }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Send. Personalization uses {{name}} in subject/body (optional).
      const testOnly: boolean = !!data?.testOnly;
      const recipients = testOnly
        ? [{ email: ADMIN_EMAIL, name: "Admin", userId: "" }]
        : sliceBatch(await getRecipients());

      // Send one email, returning {ok, status, message}. Retries once on 429.
      async function sendOne(toAddr: string, subj: string, htmlBody: string, extraHeaders: Record<string, string>): Promise<{ ok: boolean; status: number; message: string }> {
        const doFetch = () => fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: FROM,
            to: toAddr,
            subject: subj,
            html: htmlBody,
            headers: extraHeaders,
          }),
        });
        let res = await doFetch();
        if (res.status === 429) {
          const ra = Number(res.headers.get("retry-after") ?? "1");
          await new Promise((r) => setTimeout(r, Math.max(1000, ra * 1000)));
          res = await doFetch();
        }
        const text = res.ok ? "" : (await res.text()).slice(0, 300);
        return { ok: res.ok, status: res.status, message: text };
      }

      // Sending is paced at ~550ms/recipient, so anything beyond ~250 people
      // blows past the 150s edge-function idle timeout. Run the loop as a
      // background task and answer the client immediately.
      async function runBroadcast(): Promise<{ sent: number; errors: { email: string; error: string }[] }> {
        let sent = 0;
        const errors: { email: string; error: string }[] = [];
        for (const r of recipients) {
          const firstName = (r.name || "").split(" ")[0] || "there";
          const personalizedSubject = subjectIn.replace(/\{\{\s*name\s*\}\}/gi, firstName);
          const personalizedBody = bodyHtml.replace(/\{\{\s*name\s*\}\}/gi, firstName);
          // A long send takes minutes, so look again in case they changed their mind.
          if (!testOnly && !(await stillWantsNews(supabase, r.email))) continue;
          const token = await getOrCreateUnsubToken(supabase, r.email);
          const unsubUrl = `https://startupbar.co/u/${token}`;
          const html = shell({
            heading: (headlineIn || subjectIn).replace(/\{\{\s*name\s*\}\}/gi, firstName),
            bodyHtml: personalizedBody + unsubscribeFooterHtml(unsubUrl),
          });
          // Compliance record: who was mailed, when, and how it went.
          async function logSend(status: "sent" | "failed", error?: string) {
            await supabase.from("email_send_log").insert({
              message_id: `broadcast-${crypto.randomUUID()}`,
              template_name: "admin-broadcast",
              recipient_email: r.email,
              status,
              error_message: error ?? null,
              metadata: { segment, subject: subjectIn, batchSize, batchIndex },
            }).then(() => {}, () => {});
          }
          try {
            const result = await sendOne(r.email, personalizedSubject, html, marketingHeaders(unsubUrl));
            if (result.ok) {
              sent += 1;
              await logSend("sent");
            } else {
              const msg = `HTTP ${result.status} ${result.message}`;
              console.error(`broadcast send failed for ${r.email}: ${msg}`);
              errors.push({ email: r.email, error: msg });
              await logSend("failed", msg);
            }
          } catch (e) {
            const msg = String(e).slice(0, 200);
            console.error(`broadcast send exception for ${r.email}: ${msg}`);
            errors.push({ email: r.email, error: msg });
            await logSend("failed", msg);
          }
          // Pace under Resend's 2 req/s default rate limit
          await new Promise((res) => setTimeout(res, 550));
        }
        console.log(`broadcast finished: sent ${sent}/${recipients.length}, failed ${errors.length}`);
        return { sent, errors };
      }

      // Test send is a single email — keep it synchronous so the admin sees the result.
      if (testOnly) {
        const { sent, errors } = await runBroadcast();
        return new Response(JSON.stringify({ sent, failed: errors.length, total: recipients.length, errors: errors.slice(0, 25) }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const task = runBroadcast().catch((e) => console.error("broadcast task failed:", String(e)));
      const waitUntil = (globalThis as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil;
      if (waitUntil) waitUntil(task);

      return new Response(JSON.stringify({ queued: true, total: recipients.length, sent: 0, failed: 0, errors: [] }), {
        status: 202,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }


    // ---- Admin notification: no startup row lookup, sends to admin only ----
    if (type === "admin-new-application") {
      const startupName = escapeHtml(data?.startupName ?? "Unknown");
      const startupUrlRaw = String(data?.startupUrl ?? "").trim();
      // Only allow http/https so the anchor can't turn into a javascript: URL.
      // If the applicant submitted a bare domain (no scheme), try https://
      // before falling back to a placeholder so admins still get a live link.
      let startupUrlSafe = "#";
      const tryParse = (raw: string) => {
        try {
          const u = new URL(raw);
          if (u.protocol === "http:" || u.protocol === "https:") return u.href;
        } catch { /* fall through */ }
        return null;
      };
      startupUrlSafe = tryParse(startupUrlRaw) ?? (startupUrlRaw ? tryParse(`https://${startupUrlRaw}`) : null) ?? "#";

      const startupUrlAttr = escapeHtml(startupUrlSafe);
      const startupUrlText = escapeHtml(startupUrlRaw);
      const description = escapeHtml(data?.description ?? "");
      const applicantEmail = escapeHtml(data?.applicantEmail ?? "unknown");

      // Older pages don't send barFound; they only submitted once the bar was found.
      const waiting = data?.barFound === false;
      if (!waiting && isStartupId(data?.startupId)) {
        // This email already says it is ready, so the first visit needs no second one.
        const { data: own } = await supabase.from("startups").select("id").eq("id", data.startupId).eq("user_id", caller.id).maybeSingle();
        if (own) await supabase.from("email_send_log").insert({ template_name: "bar-found", recipient_email: ADMIN_EMAIL, status: "sent", metadata: { startup_id: data.startupId, via: "admin-new-application" } });
      }

      to = ADMIN_EMAIL;
      subject = waiting ? `New application, waiting for bar: ${startupName}` : `Ready to review: ${startupName}`;
      html = shell({
        heading: "New startup application",
        bodyHtml: `
          ${p(waiting ? `A new founder applied. The bar is not on the site yet, so there is nothing to review. You will get another email when it shows up.` : `A new application just landed in the review queue, with the bar already in place.`)}
          <div style="margin:0 0 20px 0;border:1px solid #e4e4e7;border-radius:6px;padding:16px 18px;background:#fafafa;">
            <p style="margin:0 0 8px 0;font-size:13px;color:#71717a;">Startup</p>
            <p style="margin:0 0 14px 0;font-size:16px;font-weight:600;color:#0a0a0a;">${startupName}</p>
            <p style="margin:0 0 8px 0;font-size:13px;color:#71717a;">Website</p>
            <p style="margin:0 0 14px 0;font-size:14px;"><a href="${startupUrlAttr}" style="color:#0a0a0a;">${startupUrlText}</a></p>
            <p style="margin:0 0 8px 0;font-size:13px;color:#71717a;">One-liner</p>
            <p style="margin:0 0 14px 0;font-size:14px;color:#27272a;">${description}</p>
            <p style="margin:0 0 8px 0;font-size:13px;color:#71717a;">Applicant</p>
            <p style="margin:0;font-size:14px;color:#27272a;">${applicantEmail}</p>
          </div>
          <p style="margin:0 0 8px 0;font-size:15px;line-height:1.6;color:#27272a;">
            <a href="https://startupbar.co/admin" style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:8px;">Review in admin →</a>
          </p>
        `,
        signoff: "StartupBar",
      });

      await sendEmail(to, subject, html);
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ---- Founder submission confirmation (no startupId required) ----
    if (type === "startup-submitted" || type === "welcome") {
      // Recipient email is always the authenticated caller — never trust the
      // request body, or anyone could send fake confirmations to any address.
      const email = caller.email;
      if (!email) return new Response("No email", { status: 400, headers: corsHeaders });

      // The welcome email is once per account, ever. Claim it atomically so a
      // second browser, device or private window can't trigger a duplicate.
      if (type === "welcome") {
        const stamp = new Date().toISOString();
        // Not every account has a profile row yet, so try to create one first.
        // A unique-violation means the row exists — fall back to a conditional
        // claim that only succeeds when nobody has been welcomed yet.
        const ins = await supabase
          .from("profiles")
          .insert({ id: caller.id, welcome_email_sent_at: stamp })
          .select("id");
        let claimedIt = !ins.error && (ins.data?.length ?? 0) > 0;
        if (ins.error) {
          const upd = await supabase
            .from("profiles")
            .update({ welcome_email_sent_at: stamp })
            .eq("id", caller.id)
            .is("welcome_email_sent_at", null)
            .select("id");
          claimedIt = !upd.error && (upd.data?.length ?? 0) > 0;
        }
        if (!claimedIt) {
          return new Response(JSON.stringify({ ok: true, skipped: "already-welcomed" }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }
      const founderNameRaw = ((data?.name as string | undefined) ?? (caller.user_metadata?.full_name as string | undefined) ?? "");
      const founderName = escapeHtml(founderNameRaw.split(" ")[0] || "Founder");
      const submitted = submittedEmail({
        firstName: founderNameRaw.split(" ")[0] || "there",
        name: String(data?.startupName ?? "your startup").slice(0, 80),
        startupId: isStartupId(data?.startupId) ? data.startupId : null,
        barFound: data?.barFound !== false,
      });

      to = email;
      subject = type === "welcome" ? `Welcome to StartupBar` : submitted.subject;
      html = shell({
        heading: type === "welcome" ? "Welcome to StartupBar." : submitted.heading,
        bodyHtml: type === "welcome"
          ? `
            ${p(`Hi ${founderName},`)}
            ${p(`Welcome to StartupBar. <a href="https://startupbar.co/apply" style="color:#111111;font-weight:600;text-decoration:underline;">Apply</a> to join the network and start getting free traffic from fellow founders.`)}
            ${p(`Building a phone app? It can join too. Add your App Store or Google Play link when you apply, and people on a phone go straight to the right store.`)}
          `
          : submitted.bodyHtml,
      });

      await sendEmail(to, subject, html);
      // They finished, so a reminder to finish would only be noise.
      if (type === "startup-submitted") await cancelReminders(supabase, RESEND_API_KEY, email.trim().toLowerCase()).catch((e) => console.error("cancel reminder failed", e));
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }



    // ---- Founder-targeted types that DO need a startup lookup ----
    const { data: startup } = await supabase
      .from("startups")
      .select("name, website_url, user_id, slug, membership_mode, supporter_until")
      .eq("id", data.startupId)
      .single();

    if (!startup) return new Response("Startup not found", { status: 404, headers: corsHeaders });

    const { data: authUser } = await supabase.auth.admin.getUserById((startup as any).user_id);
    const email = authUser?.user?.email;
    const founderName = (authUser?.user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] || "Founder";
    if (!email) return new Response("No email", { status: 400, headers: corsHeaders });

    const name = startup.name;
    const site = startup.website_url;
    to = email;

    if (type === "startup-approved" && (startup as any).membership_mode === "supporter") {
      // Supporters show no bar, so they get their benefits instead of a "keep the code" line.
      // The newsletter spot belongs to the yearly plan, and this row exists only once that is paid.
      const { data: spot } = await supabase.from("supporter_newsletter_entitlements").select("id").eq("startup_id", data.startupId).limit(1).maybeSingle();
      const live = supporterLiveEmail({
        firstName: founderName === "Founder" ? "there" : founderName,
        name: String(name),
        startupId: data.startupId,
        slug: (startup as any).slug ?? null,
        yearly: !!spot,
        appOnly: /^https:\/\/(apps\.apple|play\.google)\.com\//.test(String(site)),
      });
      subject = live.subject;
      html = shell({ heading: live.heading, bodyHtml: live.bodyHtml, topHtml: live.topHtml });
    } else if (type === "startup-approved") {
      subject = `${name} is now live on StartupBar`;
      html = shell({
        heading: "You're live.",
        bodyHtml: `
          ${p(`Hi ${founderName},`)}
          ${p(`${strong(name)} has been approved and is now showing across the StartupBar network. Other founders' sites are already discovering your startup.`)}
          ${p(`Keep the embed code on your site as long as you'd like to be featured across the StartupBar network — if it's removed, your startup will stop being shown to other founders.`)}
        `,
      });
    } else if (type === "startup-rejected") {
      const reason: string = data?.reason ?? "generic";
      const customNote: string = (data?.note ?? "").toString().trim();
      let views = 0, clicks = 0;
      if (reason === "code_removed") {
        // Without these numbers the email simply leaves that sentence out.
        const { data: days } = await supabase.from("startup_stats_daily").select("impressions_received, clicks_received").eq("startup_id", data.startupId);
        for (const d of (days ?? []) as { impressions_received: number | null; clicks_received: number | null }[]) {
          views += Number(d.impressions_received ?? 0);
          clicks += Number(d.clicks_received ?? 0);
        }
      }

      const REASONS: Record<string, { subject: string; heading: string; reasonLine: string; body: string }> = {
        not_allowed_type: {
          subject: `Update on your StartupBar application — ${name}`,
          heading: "Your site type isn't a fit",
          reasonLine: "Site type isn't allowed on StartupBar",
          body: `
            ${p(`Thanks for applying to StartupBar. After reviewing ${strong(name)}, we're unable to approve it because the site type doesn't fit the kind of products we feature on the network.`)}
            ${p(`StartupBar is built for live SaaS, indie products and founder-led startups. Directories, affiliate sites, adult content, gambling, scrapers and link-farms aren't allowed.`)}
            ${p(`If you're building something else under the same brand, you're welcome to reapply with that project.`)}
          `,
        },
        widget_hidden: {
          subject: `Action needed: StartupBar widget is hidden on ${site}`,
          heading: "Widget is installed but hidden",
          reasonLine: "Widget bar is hidden on your site",
          body: `
            ${p(`We found the StartupBar script on ${strong(site)} — but the widget bar is being hidden (CSS display:none, visibility:hidden, 0-height wrapper, or a parent element clipping it).`)}
            ${p(`The network only works when every member shows the bar to their visitors. Hiding it breaks the mutual-exchange that gives every startup free traffic — so we can't approve ${strong(name)} while it's hidden.`)}
            ${p(`Remove the CSS that hides the iframe, then reapply at <a href="https://startupbar.co/apply" style="color:#0a0a0a;">startupbar.co/apply</a> and we'll take another look right away.`)}
          `,
        },
        csp_blocked: {
          subject: `Action needed: your CSP is blocking StartupBar on ${site}`,
          heading: "Your CSP is blocking our widget script",
          reasonLine: "Content Security Policy blocks startupbar.co/widget/loader.js",
          body: `
            ${p(`The StartupBar embed snippet is on ${strong(site)}, but your site's ${strong("Content Security Policy")} is refusing to let the browser load ${strong("https://startupbar.co/widget/loader.js")}. That means the bar never actually renders for your visitors, so we can't approve ${strong(name)} until it's fixed.`)}
            ${p(`Add ${strong("https://startupbar.co")} to your ${strong("script-src")} (and ideally ${strong("frame-src")}) directive. Example:`)}
            ${p(`<code style="display:block;background:#0a0a0a;color:#e4e4e7;padding:12px 14px;border-radius:8px;font-family:ui-monospace,Menlo,monospace;font-size:12px;line-height:1.55;overflow-x:auto;">Content-Security-Policy: script-src 'self' https://startupbar.co; frame-src https://startupbar.co;</code>`)}
            ${p(`Once the policy is updated, reapply at <a href="https://startupbar.co/apply" style="color:#0a0a0a;">startupbar.co/apply</a> and we'll re-check within a few hours.`)}
          `,
        },
        csp_frame_blocked: {
          subject: `Action needed: your CSP is blocking the StartupBar bar on ${site}`,
          heading: "Your CSP is blocking the widget iframe",
          reasonLine: "Content Security Policy blocks the startupbar.co widget iframe",
          body: `
            ${p(`Good news first — our script ${strong("loads fine")} on ${strong(site)}. The problem is one step later: your ${strong("Content Security Policy")} is refusing to let the browser render the actual bar, so your visitors see a ${strong("broken frame icon")} at the top of the page where the StartupBar should be. We can't approve ${strong(name)} while the bar is broken for real users.`)}
            ${p(`The exact cause: your CSP has ${strong("no frame-src directive")}, so it falls back to ${strong("default-src 'self'")} — and that blocks the iframe we load from ${strong("https://startupbar.co")}.`)}
            ${p(`Add ${strong("frame-src")} for startupbar.co (and, if your CSP restricts images, allow favicon hosts too so the shown startup's logo can render). Full working policy:`)}
            ${p(`<code style="display:block;background:#0a0a0a;color:#e4e4e7;padding:12px 14px;border-radius:8px;font-family:ui-monospace,Menlo,monospace;font-size:12px;line-height:1.6;overflow-x:auto;white-space:pre;">Content-Security-Policy:
  script-src 'self' https://startupbar.co;
  frame-src  https://startupbar.co;
  img-src    'self' data: https://www.google.com https://*.googleusercontent.com;</code>`)}
            ${p(`Just merge those three lines into your existing CSP (don't replace it wholesale — keep whatever else you already allow). If you're on Vercel/Next.js this usually lives in ${strong("next.config.js")} headers or ${strong("middleware.ts")}; on Cloudflare it's a Transform Rule; on most Node/Express apps it's in ${strong("helmet")} config.`)}
            ${p(`Once your CSP is updated and deployed, please ${strong("reapply")} at <a href="https://startupbar.co/apply" style="color:#0a0a0a;">startupbar.co/apply</a> — we'll re-check within a few hours and approve you as soon as the bar renders properly.`)}
          `,
        },
        code_removed: codeRemovedEmail({ name: String(name), websiteUrl: String(site), startupId: String(data.startupId), views, clicks }),
        widget_not_installed: {
          subject: `${name} — StartupBar widget not installed`,
          heading: "Widget snippet not found",
          reasonLine: "StartupBar widget is not installed",
          body: `
            ${p(`We couldn't find the StartupBar embed script on ${strong(site)}. Every startup on the network needs the widget live before it can be approved.`)}
            ${p(`Add the snippet from your <a href="https://startupbar.co/dashboard" style="color:#0a0a0a;">dashboard</a> into the ${strong("&lt;head&gt;")} of your site, then reapply — approval usually happens within a few hours.`)}
          `,
        },
        low_quality: {
          subject: `Update on your StartupBar application — ${name}`,
          heading: "Site isn't ready yet",
          reasonLine: "Site doesn't meet quality standards yet",
          body: `
            ${p(`Thanks for applying. After reviewing ${strong(name)}, the site doesn't quite meet the bar for the network yet — most often that's placeholder content, a broken landing page, missing product information, or a "coming soon" page.`)}
            ${p(`Once the site has a working product page with a clear value proposition, you're very welcome to reapply.`)}
          `,
        },
        duplicate: {
          subject: `Update on your StartupBar application — ${name}`,
          heading: "Duplicate submission",
          reasonLine: "Duplicate submission detected",
          body: `
            ${p(`${strong(name)} (or another submission for ${strong(site)}) is already in our system, so we've closed this duplicate application.`)}
            ${p(`If you're locked out of the original account, just reply to this email and we'll help you regain access.`)}
          `,
        },
        broken_site: {
          subject: `Update on your StartupBar application — ${name}`,
          heading: "We couldn't load your site",
          reasonLine: "Your site couldn't be reached",
          body: `
            ${p(`We tried to review ${strong(name)} but ${strong(site)} wouldn't load — it returned an error, timed out, or wasn't reachable from our servers.`)}
            ${p(`Once the site is back up and serving normally, please reapply at <a href="https://startupbar.co/apply" style="color:#0a0a0a;">startupbar.co/apply</a>.`)}
          `,
        },
        track_mode: {
          subject: `${name} — please re-paste your StartupBar snippet`,
          heading: "The bar isn't showing on your site",
          reasonLine: "Snippet uses track-only mode, so the bar stays hidden",
          body: `
            ${p(`Your snippet on ${strong(site)} includes ${strong('data-mode="track"')}. That setting is reserved for Supporter members and hides the bar, so visitors never see it.`)}
            ${p(`Please replace your current snippet with this one, inside the ${strong("&lt;head&gt;")} of your site:`)}
            <pre style="margin:0 0 16px 0;background:#fafafa;border:1px solid #e4e4e7;border-radius:8px;padding:14px 16px;font-size:13px;line-height:1.5;color:#0a0a0a;overflow-x:auto;white-space:pre-wrap;word-break:break-all;">&lt;script async src="https://startupbar.co/widget/loader.js" data-startup-id="${String(data.startupId).replace(/[^a-zA-Z0-9-]/g, "")}"&gt;&lt;/script&gt;</pre>
            ${p(`Once it's live, reapply at <a href="https://startupbar.co/apply" style="color:#0a0a0a;">startupbar.co/apply</a> and we'll approve you as soon as the bar shows up.`)}
          `,
        },
        generic: {
          subject: `Update on your StartupBar application — ${name}`,
          heading: "Update on your application",
          reasonLine: "Does not meet approval criteria at this time",
          body: `
            ${p(`Thank you for applying to StartupBar. After reviewing ${strong(name)}, we're unable to approve it at this time.`)}
            ${p(`If you think this was a mistake or would like to reapply with changes, just reply to this email and we'll take another look.`)}
          `,
        },
      };

      const r = REASONS[reason] ?? REASONS.generic;
      const noteBlock = customNote
        ? `<div style="margin:0 0 16px 0;border-left:3px solid #0a0a0a;background:#fafafa;padding:12px 14px;border-radius:6px;font-size:14px;line-height:1.6;color:#27272a;">${customNote.replace(/</g, "&lt;").replace(/\n/g, "<br>")}</div>`
        : "";
      subject = r.subject;
      html = shell({ heading: r.heading, bodyHtml: p(`Hi ${founderName},`) + reasonBlock(r.reasonLine) + r.body + noteBlock });
    } else if (type === "startup-warning") {
      const snippet = `&lt;script async src="https://startupbar.co/widget/loader.js" data-startup-id="YOUR_ID"&gt;&lt;/script&gt;`;
      subject = `Action required: StartupBar widget not detected on ${site}`;
      html = shell({
        heading: "Widget not detected",
        bodyHtml: `
          ${p(`Hi ${founderName},`)}
          ${p(`We noticed the StartupBar widget is no longer detected on ${strong(site)}.`)}
          ${p(`Please reinstall the widget snippet within ${strong("48 hours")} to stay in the network. If the widget is still missing after that, ${name} will be automatically removed.`)}
          ${p(`The snippet to add to your ${strong("&lt;head&gt;")}:`)}
          <pre style="margin:0 0 16px 0;background:#fafafa;border:1px solid #e4e4e7;border-radius:8px;padding:14px 16px;font-size:13px;line-height:1.5;color:#0a0a0a;overflow-x:auto;white-space:pre-wrap;word-break:break-all;">${snippet}</pre>
          ${p(`You can grab your exact snippet (with your startup ID) from your <a href="https://startupbar.co/dashboard" style="color:#0a0a0a;">dashboard</a>.`)}
          ${p(`If you've already reinstalled it, no action is needed — we'll verify it shortly.`)}
        `,
      });
    } else if (type === "startup-removed-no-widget") {
      subject = `${name} has been removed from StartupBar`;
      html = shell({
        heading: "Your startup has been removed",
        bodyHtml: `
          ${p(`Hi ${founderName},`)}
          ${p(`We're writing to let you know that ${strong(name)} has been removed from the StartupBar network.`)}
          ${p(`${strong("Reason:")} The StartupBar widget was not detected on ${strong(site)} after the 48-hour grace period we issued.`)}
          ${p(`Every startup in the network is required to keep the widget installed — that mutual exchange is what makes free traffic work for everyone.`)}
          ${p(`If you reinstall the widget and want to rejoin, you're welcome to reapply at <a href="https://startupbar.co/apply" style="color:#0a0a0a;">startupbar.co/apply</a>.`)}
        `,
      });
    } else {
      return new Response("Unknown email type", { status: 400, headers: corsHeaders });
    }

    await sendEmail(to, subject, html);
    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("send-email error:", e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
