import { StartupCategorySelect } from "@/components/StartupCategorySelect";
import { OfferPrice, XmasTag } from "@/components/ClickPrice";
import { offerUsd, supporterPrice, usd } from "@/lib/checkout-plans";
import { getNextSupporterPayment } from "@/lib/supporter-payment.functions";
import { isStartupCategory } from "@/lib/startup-categories";
import { SUPPORTER_EXPECT, SUPPORTER_PRICES_USD, type SupporterPlanTerm } from "@/lib/supporter";
import { AppLinksCell } from "@/components/account/AppLinksCell";
import { isAppOnly, type AppLinks } from "@/lib/app-links";
import { SupporterTermPicker, checkoutProblem } from "@/components/SupporterTerm";
import { supporterReturn } from "@/lib/supporter-return";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ArrowUpRight, Check, ChevronDown, Info, Plus, User } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AvatarCropDialog } from "@/components/AvatarCropDialog";
import { LegacyPromotionBilling } from "@/components/LegacyPromotionBilling";
import { BoostClicksButton } from "@/components/BoostClicksDialog";
import { EmailSettings } from "@/components/email/EmailSettings";
import { deleteMyAccount } from "@/lib/account.functions";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/account")({
  validateSearch: z.object({ remove: z.string().uuid().optional().catch(undefined), tab: z.enum(["profile", "startups", "emails"]).optional().catch(undefined) }),
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary" },
      { property: "og:type", content: "website" },
      { property: "og:title", content: "Account — StartupBar" },
      { property: "og:description", content: "Manage your StartupBar profile, startups, and account settings." },
      { title: "Account — StartupBar" },
      { name: "description", content: "Manage your StartupBar profile, startups, and account settings." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

interface Startup extends AppLinks {
  id: string;
  name: string;
  website_url: string;
  description: string;
  category: string | null;
  status: "pending" | "approved" | "rejected";
  logo_url: string | null;
  user_id: string;
  slug: string | null;
  founder_name: string | null;
  founder_quote: string | null;
  founder_avatar_url: string | null;
  widget_placement: "top" | "bottom" | null;
  membership_mode?: string | null;
  supporter_until?: string | null;
  supporter_cancel_at_period_end?: boolean | null;
  tracking_last_seen_at?: string | null;
  pending_name?: string | null;
  pending_description?: string | null;
  edit_status?: string | null;
  edit_submitted_at?: string | null;
}


const STATUS_LABEL = { pending: "In review", approved: "Live", rejected: "Not approved" } as const;

function LogoPreview({ logoUrl, websiteUrl, size = 40 }: { logoUrl: string | null; websiteUrl: string; size?: number }) {
  const domain = (() => { try { return new URL(websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`).hostname.replace(/^www\./, ""); } catch { return websiteUrl; } })();
  const src = logoUrl || `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
  return (
    <div
      aria-hidden="true"
      className="acx-logo"
      style={{
        width: size, height: size,
        backgroundImage: `url(${src})`,
        backgroundSize: logoUrl ? "cover" : "62%",
        borderRadius: Math.round(size * 0.27),
      }}
    />
  );
}

function MembershipSection({ startup, onUpdate }: {
  startup: Startup;
  onUpdate: (id: string, data: Partial<Startup>) => void;
}) {
  const isSupporter = startup.membership_mode === "supporter";
  const appOnly = isAppOnly(startup.website_url);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [term, setTerm] = useState<SupporterPlanTerm>("monthly");
  const renewing = isSupporter && !startup.supporter_cancel_at_period_end;
  // The charge can be discounted, so it comes from Dodo. Without an answer only the date shows.
  const { data: next } = useQuery({ queryKey: ["supporter-next-payment", startup.id], queryFn: () => getNextSupporterPayment({ data: { startupId: startup.id } }), enabled: renewing, staleTime: 300_000 });
  const { data: clicks } = useQuery({
    queryKey: ["supporter-clicks", startup.id], enabled: isSupporter, staleTime: 300_000,
    queryFn: async () => {
      const count = () => supabase.from("clicks").select("id", { count: "exact", head: true }).eq("shown_startup_id", startup.id);
      const [bar, own] = await Promise.all([count().not("host_startup_id", "is", null), count().is("host_startup_id", null)]);
      if (bar.error || own.error) throw bar.error ?? own.error;
      return { bar: bar.count ?? 0, own: own.count ?? 0 };
    },
  });

  async function goBarFree() {
    if (busy) return;
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const returnUrl = `${window.location.origin}/account?supporter=1&sid=${encodeURIComponent(startup.id)}`;
    const { data, error } = await supabase.functions.invoke("create-dodo-checkout", {
      body: {
        kind: "supporter",
        term,
        startup_id: startup.id,
        email: u.user?.email,
        name: u.user?.user_metadata?.full_name,
        return_url: returnUrl,
      },
    });
    setBusy(false);
    if (error || !data?.payment_link) { toast.error(await checkoutProblem(error)); return; }
    window.location.href = data.payment_link;
  }

  if (!isSupporter) {
    return (
      <section className="acx-cell acx-wide">
        <div className="acx-cell-head">
          <div>
            <h3>{appOnly ? "Become a Supporter" : "Go Bar Free"}</h3>
            <p>{appOnly ? "Apps without a website show in the network while they are Supporters." : "Keep your listing in the network without showing the bar on your site. You get the same top share as our biggest free members, stand out on the network page and the leaderboard, and keep your full dashboard."}</p>
          </div>
          <span className="acx-price"><span><OfferPrice full={SUPPORTER_PRICES_USD[term]} /> / {term === "monthly" ? "month" : "year"}</span><XmasTag className="shrink-0" /></span>
        </div>
        <SupporterTermPicker value={term} onChange={setTerm} />
        <div className="acx-row">
          <button type="button" disabled={busy} onClick={goBarFree} className="dbx-solid">
            {busy ? "Opening checkout…" : `Become a Supporter for ${usd(offerUsd(SUPPORTER_PRICES_USD[term]))}`}
          </button>
          <a href="/pricing#supporter" className="dbx-ghost">How it works</a>
        </div>
        <p className="acx-hint">{SUPPORTER_EXPECT} {supporterPrice(term)} including tax. Charged today and starts once your payment is confirmed. Cancel renewal anytime.</p>
      </section>
    );
  }


  const until = startup.supporter_until ? new Date(startup.supporter_until) : null;
  const renews = until ? until.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : null;
  const cancelling = !!startup.supporter_cancel_at_period_end;
  const seen = startup.tracking_last_seen_at ? new Date(startup.tracking_last_seen_at) : null;
  const trackingLive = !!seen && Date.now() - seen.getTime() < 7 * 24 * 60 * 60 * 1000;
  const snippet = `<script async src="https://startupbar.co/widget/loader.js" data-startup-id="${startup.id}" data-mode="track"></script>`;

  async function cancelRenewal() {
    if (busy) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("create-dodo-checkout", {
      body: { action: "cancel_supporter", startup_id: startup.id },
    });
    setBusy(false);
    if (error || (data as any)?.error) { toast.error("Could not cancel right now — please try again."); return; }
    toast.success("Auto-renewal cancelled", { description: renews ? `Your Supporter access continues until ${renews}.` : undefined });
    onUpdate(startup.id, { supporter_cancel_at_period_end: true });
  }

  async function switchToWidget() {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.from("startups").update({ membership_mode: "widget" } as never).eq("id", startup.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Switched to the free bar", { description: "Install the bar snippet on your site. Your paid time keeps running." });
    onUpdate(startup.id, { membership_mode: "widget" });
  }

  return (
    <section className="acx-cell acx-wide">
      <div className="acx-cell-head">
        <div>
          <h3>Supporter membership</h3>
          <p>No bar on your site. You get the same top share of the network as our biggest free members.</p>
        </div>
        {renews && (
          <p className="acx-renews"><strong>{renews}</strong>{cancelling ? "Ends, renewal is off"
            : !next ? "Next payment"
            : next.thenFull ? <>Next payment, {usd(next.usd)}<br />Then {usd(SUPPORTER_PRICES_USD[next.term])} a {next.term === "monthly" ? "month" : "year"}</>
            : `Next payment, ${usd(next.usd)} a ${next.term === "monthly" ? "month" : "year"}`}</p>
        )}
      </div>
      {clicks && <p className="acx-note"><strong>{clicks.bar + clicks.own} {clicks.bar + clicks.own === 1 ? "click" : "clicks"} so far.</strong> {clicks.bar} from the bar on other sites, {clicks.own} from StartupBar’s own pages.</p>}
      {!appOnly && <p className="acx-note">
        <strong>{trackingLive ? "Analytics code found." : "Analytics code not found."}</strong>{" "}
        {trackingLive ? "Your visitor map and site stats are live." : "Add it to your site to see your own visitor map and stats."}
      </p>}
      {!trackingLive && !appOnly && (
        <div className="acx-code">
          <code>{snippet}</code>
          <button
            type="button"
            onClick={() => { navigator.clipboard.writeText(snippet); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
            className="dbx-ghost"
          >
            {copied ? "Copied" : "Copy code"}
          </button>
        </div>
      )}
      <div className="acx-row">
        {!cancelling && <button type="button" disabled={busy} onClick={cancelRenewal} className="dbx-ghost">Cancel renewal</button>}
        {!appOnly && <button type="button" disabled={busy} onClick={switchToWidget} className="dbx-ghost">Switch to the free bar</button>}
      </div>
      <p className="acx-hint">Cancelling stops the next payment. Access continues until the date above. Paid periods are non-refundable except where required by law.</p>
    </section>
  );
}

function StartupCard({ startup, onUpdate, onDelete }: {
  startup: Startup;
  onUpdate: (id: string, data: Partial<Startup>) => void;
  onDelete: (id: string) => void;
}) {
  const editPending = startup.edit_status === "pending";
  const isSupporterMode = startup.membership_mode === "supporter";
  const appOnly = isAppOnly(startup.website_url);
  const [expanded, setExpanded] = useState(false);
  const [savingCategory, setSavingCategory] = useState(false);
  const [sName, setSName] = useState(startup.pending_name ?? startup.name);
  const [sDesc, setSDesc] = useState(startup.pending_description ?? startup.description);
  const [fQuote, setFQuote] = useState(startup.founder_quote ?? "");
  const [placement, setPlacement] = useState<"top" | "bottom">(startup.widget_placement === "bottom" ? "bottom" : "top");
  const [savingPlacement, setSavingPlacement] = useState(false);
  const [placementInfo, setPlacementInfo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingFounder, setSavingFounder] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logoUrl, setLogoUrl] = useState(startup.logo_url);
  const [reviewOpen, setReviewOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { remove } = Route.useSearch();
  useEffect(() => {
    if (remove === startup.id) {
      setExpanded(true);
      setConfirmDelete(true);
    }
  }, [remove, startup.id]);

  useEffect(() => {
    const request = (event: Event) => {
      if (!(event instanceof CustomEvent) || event.detail !== startup.id || deleting) return;
      setExpanded(true);
      setConfirmDelete(true);
    };
    window.addEventListener("startup-removal-requested", request);
    return () => window.removeEventListener("startup-removal-requested", request);
  }, [startup.id, deleting]);

  const baseName = startup.pending_name ?? startup.name;
  const baseDesc = startup.pending_description ?? startup.description;
  const hasChanges = sName.trim() !== baseName || sDesc.trim() !== baseDesc;
  const founderChanged = fQuote.trim() !== (startup.founder_quote ?? "");
  // An already-approved listing stays live while an edit waits for review.
  const keepsLive = startup.status === "approved";
  const siteHref = startup.website_url.startsWith("http") ? startup.website_url : `https://${startup.website_url}`;
  const domain = startup.website_url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

  function onSubmitClick(e: React.FormEvent) {
    e.preventDefault();
    if (!hasChanges || saving) return;
    setReviewOpen(true);
  }

  async function confirmSubmit() {
    setSaving(true);
    const patch = keepsLive
      ? {
          pending_name: sName.trim(),
          pending_description: sDesc.trim(),
          edit_status: "pending",
          edit_submitted_at: new Date().toISOString(),
        }
      : { name: sName.trim(), description: sDesc.trim(), status: "pending" as const };
    const { error } = await supabase.from("startups").update(patch as never).eq("id", startup.id);
    setSaving(false);
    setReviewOpen(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Sent for review", {
      description: keepsLive
        ? "Your listing stays live with its current text until we approve the change."
        : "We usually review within 24 hours.",
    });
    onUpdate(startup.id, patch as Partial<Startup>);
  }

  async function withdrawEdit() {
    setSaving(true);
    const { error } = await supabase.from("startups").update({
      pending_name: null,
      pending_description: null,
      edit_status: "none",
      edit_submitted_at: null,
    } as never).eq("id", startup.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setSName(startup.name);
    setSDesc(startup.description);
    toast.success("Changes withdrawn");
    onUpdate(startup.id, { pending_name: null, pending_description: null, edit_status: "none", edit_submitted_at: null });
  }

  async function saveCategory(category: string) {
    if (!isStartupCategory(category) || savingCategory) return;
    setSavingCategory(true);
    const { data, error } = await supabase.from("startups")
      .update({ category }).eq("id", startup.id).eq("user_id", startup.user_id)
      .select("category").single();
    setSavingCategory(false);
    if (error || !data) { toast.error("Could not save category. Please try again."); return; }
    onUpdate(startup.id, { category: data.category });
    toast.success("Category updated");
  }

  async function saveFounder() {
    setSavingFounder(true);
    const patch = { founder_quote: fQuote.trim() || null };
    const { error } = await supabase.from("startups").update(patch as any).eq("id", startup.id);
    setSavingFounder(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Founder profile updated");
    onUpdate(startup.id, patch as any);
  }

  async function savePlacement(next: "top" | "bottom") {
    if (next === placement || savingPlacement) return;
    const prev = placement;
    setPlacement(next);
    setSavingPlacement(true);
    const { error } = await supabase.from("startups").update({ widget_placement: next } as any).eq("id", startup.id);
    setSavingPlacement(false);
    if (error) { setPlacement(prev); toast.error(error.message); return; }
    toast.success(next === "top" ? "Bar will show at the top" : "Bar will show at the bottom", {
      description: "Live on your site within a page refresh.",
    });
    onUpdate(startup.id, { widget_placement: next } as any);
  }


  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error("Image must be under 2 MB"); return; }

    setUploading(true);
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      toast.error("Please sign in again to upload your logo");
      setUploading(false);
      return;
    }

    const ext = file.name.split(".").pop();
    const path = `${userData.user.id}/${startup.id}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("startup-logos")
      .upload(path, file, { upsert: true, contentType: file.type });

    if (uploadErr) { toast.error(uploadErr.message); setUploading(false); return; }

    const { data: { publicUrl } } = supabase.storage.from("startup-logos").getPublicUrl(path);
    const urlWithBust = `${publicUrl}?t=${Date.now()}`;

    const { error: dbErr } = await supabase.from("startups").update({ logo_url: publicUrl }).eq("id", startup.id);
    if (dbErr) { toast.error(dbErr.message); setUploading(false); return; }

    setLogoUrl(urlWithBust);
    onUpdate(startup.id, { logo_url: publicUrl });
    toast.success("Logo updated");
    setUploading(false);
    e.target.value = "";
  }

  async function removeLogo() {
    const { error } = await supabase.from("startups").update({ logo_url: null }).eq("id", startup.id);
    if (error) { toast.error(error.message); return; }
    setLogoUrl(null);
    onUpdate(startup.id, { logo_url: null });
    toast.success("Logo removed");
  }

  async function handleDelete() {
    setDeleting(true);
    const { error } = await supabase.from("startups").delete().eq("id", startup.id);
    setDeleting(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Startup deleted");
    window.dispatchEvent(new CustomEvent("startup-deleted"));
    onDelete(startup.id);
  }

  return (
    <article id={`startup-${startup.id}`} className="dbx-card acx-startup">
      <div className="acx-startup-head">
        <button type="button" className="acx-open" aria-expanded={expanded} aria-controls={`settings-${startup.id}`} onClick={() => setExpanded(!expanded)}>
          <LogoPreview logoUrl={logoUrl} websiteUrl={startup.website_url} size={56} />
          <span className="acx-who">
            <span><strong>{startup.name}</strong><span className="dbx-status" data-status={startup.status}>{STATUS_LABEL[startup.status]}</span></span>
            <small>{domain}</small>
          </span>
        </button>
        <div className="acx-startup-actions">
          <a href={siteHref} target="_blank" rel="noopener noreferrer" className="dbx-ghost acx-visit">Visit<ArrowUpRight aria-hidden="true" /></a>
          {startup.status === "approved" && <BoostClicksButton startupId={startup.id} startupName={startup.name} />}
          <button type="button" className="dbx-ghost acx-toggle" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} aria-controls={`settings-${startup.id}`}>
            {expanded ? "Close" : "Settings"}<ChevronDown aria-hidden="true" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="acx-cells" id={`settings-${startup.id}`}>
          <form onSubmit={onSubmitClick} className="acx-cell acx-tall">
            <div className="acx-cell-head"><div><h3>Listing</h3><p>What founders see across the network.</p></div></div>
            <div className="acx-upload">
              <LogoPreview logoUrl={logoUrl} websiteUrl={startup.website_url} size={72} />
              <div>
                <input ref={fileInputRef} type="file" aria-label="Startup logo" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml" className="hidden" onChange={handleLogoUpload} />
                <div className="acx-row">
                  <button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()} className="dbx-ghost">
                    {uploading ? "Uploading…" : logoUrl ? "Replace logo" : "Upload logo"}
                  </button>
                  {logoUrl && <button type="button" onClick={removeLogo} className="acx-link">Remove</button>}
                </div>
                <p className="acx-hint">PNG, JPG, WebP or SVG, under 2 MB</p>
              </div>
            </div>

            {editPending && (
              <div className="acx-note acx-note-row">
                <span><strong>Changes in review.</strong> Your listing stays live with its current text until we approve them.</span>
                <button type="button" onClick={withdrawEdit} disabled={saving} className="acx-link">Withdraw</button>
              </div>
            )}

            <label className="acx-field">
              <span>Startup name</span>
              <input required maxLength={60} value={sName} onChange={(e) => setSName(e.target.value)} />
            </label>
            <label className="acx-field">
              <span>One-liner<small>{sDesc.length}/100</small></span>
              <textarea required maxLength={100} rows={2} value={sDesc} onChange={(e) => setSDesc(e.target.value)} />
            </label>
            <div className="acx-field">
              <label htmlFor={`category-${startup.id}`}>Category</label>
              <StartupCategorySelect id={`category-${startup.id}`} value={startup.category ?? ""} onChange={saveCategory} disabled={savingCategory} />
            </div>
            <label className="acx-field">
              <span>{appOnly ? "Store page" : "Website"}<small>Can't be changed</small></span>
              <input value={startup.website_url} disabled />
            </label>

            {hasChanges && (
              <p className="acx-note">
                {keepsLive
                  ? "We review name and one-liner changes. Your listing stays live and unchanged in the meantime."
                  : "Changing your name or one-liner sends it back for review before it goes live again."}
              </p>
            )}
            <div className="acx-row acx-end">
              <button type="submit" disabled={saving || !hasChanges} className="dbx-solid">
                {saving ? "Submitting…" : hasChanges ? "Submit for review" : "Saved"}
              </button>
            </div>
          </form>

          {!isSupporterMode && !appOnly && (
            <section className="acx-cell">
              <div className="acx-cell-head">
                <div><h3>Bar placement</h3><p>Where the bar sits on your site. It changes right away.</p></div>
                <button type="button" aria-label="About bar placement" aria-expanded={placementInfo} onClick={() => setPlacementInfo((v) => !v)} className="acx-info"><Info aria-hidden="true" /></button>
              </div>
              <div className="acx-places">
                {(["top", "bottom"] as const).map((p) => (
                  <button key={p} type="button" aria-pressed={placement === p} disabled={savingPlacement} onClick={() => savePlacement(p)}>
                    <span className="acx-mini" data-place={p} aria-hidden="true"><i /><b /><b /></span>
                    <span>{p === "top" ? "Top" : "Bottom"}{placement === p && <Check aria-hidden="true" />}</span>
                  </button>
                ))}
              </div>
              {placementInfo && (
                <div className="acx-note acx-about">
                  <p>Top usually performs better. Visitors expect a thin strip at the top, so it gets more attention and clicks than a bottom bar, which competes with cookie banners, chat bubbles and mobile toolbars.</p>
                  <p>It also affects the traffic you receive. The more impressions your site sends into the network over the last 7 days, the more often your startup is shown on other members' sites, up to 4x the baseline. Placement doesn't change your weight directly, but a bottom bar tends to be seen and clicked less, so your incoming traffic can drift down.</p>
                  <p>Bottom is fully supported if it suits your design. You can switch back any time.</p>
                </div>
              )}
            </section>
          )}

          <AppLinksCell startup={startup} onSaved={(patch) => onUpdate(startup.id, patch)} />

          <section className="acx-cell">
            <div className="acx-cell-head">
              <div><h3>Founder quote</h3><p>Shown with the name and photo from your profile.</p></div>
              {startup.status === "approved" && startup.slug && (
                <a href={`/startup/${startup.slug}`} target="_blank" rel="noopener noreferrer" className="acx-link">View page<ArrowUpRight aria-hidden="true" /></a>
              )}
            </div>
            <label className="acx-field">
              <span>Your quote<small>{fQuote.length}/240</small></span>
              <textarea maxLength={240} rows={4} value={fQuote} onChange={(e) => setFQuote(e.target.value)} placeholder="Why you built it, in one sentence." />
            </label>
            <div className="acx-row acx-end">
              <button type="button" onClick={saveFounder} disabled={savingFounder || !founderChanged} className="dbx-solid">
                {savingFounder ? "Saving…" : !founderChanged && fQuote.trim() ? "Saved" : "Save quote"}
              </button>
            </div>
          </section>

          <MembershipSection startup={startup} onUpdate={onUpdate} />
          <LegacyPromotionBilling startupId={startup.id} />

          <section className="acx-cell acx-wide acx-remove">
            <div>
              <h3>{confirmDelete ? `Remove ${startup.name} for good?` : "Remove this startup"}</h3>
              <p>{confirmDelete ? "Permanently remove this listing? This cannot be undone and does not cancel billing or issue a refund." : "Takes the listing and its stats out of the network."}</p>
            </div>
            {!confirmDelete ? (
              <button type="button" onClick={() => setConfirmDelete(true)} className="dbx-ghost">Delete</button>
            ) : (
              <div className="acx-row">
                <button type="button" onClick={() => setConfirmDelete(false)} className="dbx-ghost">Cancel</button>
                <button type="button" onClick={handleDelete} disabled={deleting} className="dbx-solid acx-danger">{deleting ? "Deleting…" : "Yes, delete"}</button>
              </div>
            )}
          </section>
        </div>
      )}

      <Dialog open={reviewOpen} onOpenChange={(o) => !saving && setReviewOpen(o)}>
        <DialogContent className="acx-dialog sm:max-w-[460px]">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <LogoPreview logoUrl={logoUrl} websiteUrl={startup.website_url} size={44} />
              <div className="min-w-0 flex-1 text-left">
                <DialogTitle className="text-base font-semibold text-black truncate">{sName.trim() || startup.name}</DialogTitle>
                <p className="text-xs text-black/40 truncate">{startup.website_url}</p>
              </div>
            </div>
            <DialogDescription className="pt-3 text-left text-sm leading-relaxed text-black/60">
              {keepsLive ? (
                <>Your changes will be sent to the StartupBar team for review. <span className="font-medium text-black/80">{startup.name}</span> stays live on the network with its current text until they're approved.</>
              ) : (
                <>Your changes will be sent to the StartupBar team for review. During this time <span className="font-medium text-black/80">{sName.trim() || startup.name}</span> will be temporarily removed from the network and won't appear in the widget or leaderboard.</>
              )}
            </DialogDescription>
          </DialogHeader>
          <p className="acx-note">{keepsLive ? "Reviews usually take under 24 hours. Nothing changes on your live listing until then." : "Reviews usually take under 24 hours. You'll be back live as soon as it's approved."}</p>
          <DialogFooter className="gap-2 sm:gap-2">
            <button type="button" onClick={() => setReviewOpen(false)} disabled={saving} className="dbx-ghost">Cancel</button>
            <button type="button" onClick={confirmSubmit} disabled={saving} className="dbx-solid">{saving ? "Submitting…" : "Submit for review"}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
}

const TABS = [
  { key: "profile" as const, label: "Profile" },
  { key: "startups" as const, label: "Startups" },
  { key: "emails" as const, label: "Emails" },
];

function Avatar({ url, size }: { url: string | null; size: number }) {
  return (
    <span className="acx-avatar" style={{ width: size, height: size }}>
      {url ? <img src={url} alt="" /> : <User aria-hidden="true" />}
    </span>
  );
}

function AccountPage() {
  const [tab, setTab] = useState<"profile" | "startups" | "emails">("profile");
  const { remove, tab: linkedTab } = Route.useSearch();
  useEffect(() => { if (remove) setTab("startups"); else if (linkedTab) setTab(linkedTab); }, [remove, linkedTab]);
  const [email, setEmail] = useState("");

  const [name, setName] = useState("");
  const [twitter, setTwitter] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [startups, setStartups] = useState<Startup[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      setUserId(u.user.id);
      setEmail(u.user.email ?? "");

      // Profile fields live in public.profiles (auth metadata gets overwritten
      // by Google on every sign-in), falling back to metadata when unset.
      const { data: prof } = await supabase.rpc("get_my_profile");
      const p = Array.isArray(prof) ? prof[0] : null;
      setName(p?.full_name ?? u.user.user_metadata?.full_name ?? "");
      setTwitter(p?.twitter_handle ?? u.user.user_metadata?.twitter_handle ?? "");
      setAvatarUrl(p?.avatar_url ?? u.user.user_metadata?.avatar_url ?? u.user.user_metadata?.picture ?? null);

      const { data } = await supabase
        .from("startups").select("id, name, website_url, description, category, status, logo_url, user_id, slug, founder_name, founder_quote, founder_avatar_url, widget_placement, pending_name, pending_description, edit_status, edit_submitted_at, membership_mode, supporter_until, supporter_cancel_at_period_end, tracking_last_seen_at, app_store_url, play_store_url").eq("user_id", u.user.id).order("created_at", { ascending: true });
      if (data) setStartups(data as Startup[]);
      setLoaded(true);

      // Returning from the Supporter checkout: confirm the subscription and
      // stamp it onto the listing, then refresh the row.
      const params = new URLSearchParams(window.location.search);
      const sid = params.get("sid");
      const { subscriptionId: sub, failed } = supporterReturn(params);
      if (params.get("supporter") === "1" && sid) {
        window.history.replaceState({}, "", "/account");
        if (failed) {
          toast.error("Your payment didn't go through.", { description: "Nothing has changed on your listing. You can try again or use another card.", duration: 12000 });
          return;
        }
        const t = toast.loading("Confirming your membership…");
        const { data: conf } = await supabase.functions.invoke("create-dodo-checkout", {
          body: { action: "confirm_supporter", subscription_id: sub, startup_id: sid },
        });
        toast.dismiss(t);
        if ((conf as any)?.activated) {
          toast.success("You're a Supporter. The bar is off for your site.");
          const { data: fresh } = await supabase
            .from("startups").select("id, name, website_url, description, category, status, logo_url, user_id, slug, founder_name, founder_quote, founder_avatar_url, widget_placement, pending_name, pending_description, edit_status, edit_submitted_at, membership_mode, supporter_until, supporter_cancel_at_period_end, tracking_last_seen_at, app_store_url, play_store_url").eq("user_id", u.user.id).order("created_at", { ascending: true });
          if (fresh) setStartups(fresh as Startup[]);
        } else {
          toast.info("Checkout completed — we're confirming your membership.", { duration: 8000 });
        }
      }
    })();
  }, []);

  function normalizeTwitter(input: string): string {
    return input.trim().replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "").trim();
  }

  async function persistProfile(fields: { full_name?: string | null; avatar_url?: string | null; twitter_handle?: string | null }) {
    if (!userId) return "Please sign in again";
    const { error } = await supabase.from("profiles").upsert({ id: userId, ...fields }, { onConflict: "id" });
    if (error) return error.message;
    // Keep auth metadata roughly in sync for greetings/emails (best effort).
    await supabase.auth.updateUser({ data: fields }).catch(() => {});
    return null;
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    const handle = normalizeTwitter(twitter);
    const err = await persistProfile({ full_name: name, twitter_handle: handle || null });
    setSavingProfile(false);
    if (err) toast.error(err);
    else { setTwitter(handle); toast.success("Profile updated"); }
  }


  function handleAvatarPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!userId) { toast.error("Please sign in again"); return; }
    if (!file.type.startsWith("image/")) { toast.error("Please choose an image"); return; }
    setPendingAvatarFile(file);
  }

  async function uploadCroppedAvatar(blob: Blob) {
    setPendingAvatarFile(null);
    if (!userId) return;
    setUploadingAvatar(true);
    const path = `${userId}/avatar.jpg`;
    const { error: uploadErr } = await supabase.storage
      .from("avatars")
      .upload(path, blob, { upsert: true, contentType: "image/jpeg" });
    if (uploadErr) { toast.error(uploadErr.message); setUploadingAvatar(false); return; }

    const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(path);
    const bustedUrl = `${publicUrl}?v=${Date.now()}`;

    const err = await persistProfile({ avatar_url: bustedUrl });
    if (err) { toast.error(err); setUploadingAvatar(false); return; }

    setAvatarUrl(bustedUrl);
    toast.success("Profile picture updated");
    setUploadingAvatar(false);
  }

  async function removeAvatar() {
    const err = await persistProfile({ avatar_url: null });
    if (err) { toast.error(err); return; }
    setAvatarUrl(null);
    toast.success("Profile picture removed");
  }

  function handleUpdate(id: string, data: Partial<Startup>) {
    setStartups((prev) => prev.map((s) => s.id === id ? { ...s, ...data } : s));
  }

  useWebMCP({
    name: "request_startup_removal",
    description: "Open the existing deletion confirmation for a startup shown in Your startups. The user must click Yes, delete; this tool never deletes or cancels billing.",
    annotations: { readOnlyHint: false, untrustedContentHint: true },
    enabled: Boolean(userId) && tab === "startups" && !deletingAccount,
    inputSchema: { type: "object", properties: { startup_id: { type: "string", description: "The ID of your startup currently shown on Account." } }, required: ["startup_id"] },
    execute: ({ startup_id }: { startup_id: string }) => runWebMCPTool("request_startup_removal", () => {
      const parsed = z.string().uuid().safeParse(startup_id);
      if (!parsed.success) throw new Error("Invalid startup ID.");
      const target = startups.find(s => s.id === startup_id);
      if (!target) throw new Error("Startup is not shown in your Account.");
      const section = document.getElementById(`startup-${target.id}`);
      if (!section) throw new Error("Open Your startups before requesting removal.");
      window.dispatchEvent(new CustomEvent("startup-removal-requested", { detail: target.id }));
      section.scrollIntoView({ block: "center", behavior: "smooth" });
      return `Awaiting your confirmation to remove ${target.name}. Nothing has been deleted.`;
    }),
  });

  function handleDelete(id: string) {
    setStartups((prev) => prev.filter((s) => s.id !== id));
  }

  async function confirmDeleteAccount() {
    if (deleteConfirm.trim().toLowerCase() !== "delete") {
      toast.error('Type "delete" to confirm');
      return;
    }
    setDeletingAccount(true);
    const t = toast.loading("Deleting your account…");
    try {
      await deleteMyAccount();
      toast.success("Your account has been deleted", { id: t });
      await supabase.auth.signOut();
      window.location.href = "/";
    } catch (e) {
      toast.error(`Couldn't delete your account: ${String(e).slice(0, 160)}`, { id: t });
      setDeletingAccount(false);
    }
  }

  const live = startups.filter((s) => s.status === "approved").length;

  return (
    <>
    <DashboardLayout>
      <div className="dbx acx">
        <header className="dbx-head acx-head">
          <Avatar url={avatarUrl} size={64} />
          <div className="dbx-title">
            <p>Account settings</p>
            <div><h1><span>{name || "Your account"}</span></h1></div>
            <p>{email}</p>
          </div>
          {startups.length > 0 && <span className="dbx-status" data-status={live ? "approved" : "pending"}>{live ? `${live} startup${live === 1 ? "" : "s"} live` : "Nothing live yet"}</span>}
        </header>

        <nav aria-label="Account settings" className="dbx-switch acx-tabs">
          {TABS.map(({ key, label }) => (
            <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>
          ))}
        </nav>

        <div key={tab} className="page-enter min-w-0">
          {tab === "profile" ? (
            <div className="acx-stack">
              <form onSubmit={saveProfile} className="acx-stage acx-profile">
                <div className="acx-cell acx-me">
                  <Avatar url={avatarUrl} size={132} />
                  <strong>{name || "Your name"}</strong>
                  <small>{twitter.trim() ? `@${normalizeTwitter(twitter)}` : "Your founder photo"}</small>
                  <input ref={avatarInputRef} type="file" aria-label="Profile picture" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={handleAvatarPick} />
                  <div className="acx-row">
                    <button type="button" disabled={uploadingAvatar} onClick={() => avatarInputRef.current?.click()} className="dbx-ghost">
                      {uploadingAvatar ? "Uploading…" : avatarUrl ? "Replace photo" : "Upload photo"}
                    </button>
                    {avatarUrl && <button type="button" onClick={removeAvatar} className="acx-link">Remove</button>}
                  </div>
                </div>
                <div className="acx-cell">
                  <div className="acx-cell-head"><div><h2>Your profile</h2><p>Your name, photo and X handle show on your startup pages.</p></div></div>
                  <label className="acx-field">
                    <span>Display name</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
                  </label>
                  <label className="acx-field">
                    <span>X handle<small>Paste a handle or a link</small></span>
                    <span className="acx-at"><i>@</i><input value={twitter} onChange={(e) => setTwitter(e.target.value)} placeholder="yourhandle" /></span>
                  </label>
                  <label className="acx-field">
                    <span>Email<small>Private, can't be changed</small></span>
                    <input value={email} disabled />
                  </label>
                  <div className="acx-row acx-end">
                    <button type="submit" disabled={savingProfile} className="dbx-solid">{savingProfile ? "Saving…" : "Save profile"}</button>
                  </div>
                </div>
              </form>

              <section className="dbx-card acx-remove">
                <div>
                  <h3>Delete your account</h3>
                  <p>Removes your listings, profile and analytics for good, and takes your email off every list. This cannot be undone.</p>
                </div>
                <button type="button" onClick={() => { setDeleteConfirm(""); setDeleteAccountOpen(true); }} className="dbx-ghost">Delete account</button>
              </section>
            </div>
          ) : tab === "emails" ? (
            <EmailSettings />
          ) : !loaded ? (
            <div aria-label="Loading your startups" className="acx-loading" />
          ) : startups.length === 0 ? (
            <div className="acx-stage acx-none">
              <h2>No startups yet</h2>
              <p>List your first startup to join the network.</p>
              <Link to="/apply" className="dbx-solid"><Plus aria-hidden="true" />Add your startup</Link>
            </div>
          ) : (
            <div className="acx-stack">
              {startups.map((s) => (
                <StartupCard key={s.id} startup={s} onUpdate={handleUpdate} onDelete={handleDelete} />
              ))}
              <Link to="/apply" className="acx-add"><i><Plus aria-hidden="true" /></i>Add another startup</Link>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
    <AvatarCropDialog
      file={pendingAvatarFile}
      onCancel={() => setPendingAvatarFile(null)}
      onConfirm={uploadCroppedAvatar}
    />
    <Dialog open={deleteAccountOpen} onOpenChange={(v) => { if (!deletingAccount) setDeleteAccountOpen(v); }}>
      <DialogContent className="acx-dialog sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Delete your account</DialogTitle>
          <DialogDescription>
            This deletes your listings, profile, analytics and saved startups permanently, and adds your email to our do not contact list. Payment records are kept only as long as tax law requires.
          </DialogDescription>
        </DialogHeader>
        <label className="acx-field">
          <span>Type delete to confirm</span>
          <input value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} placeholder="delete" />
        </label>
        <DialogFooter className="gap-2 sm:gap-2">
          <button type="button" disabled={deletingAccount} onClick={() => setDeleteAccountOpen(false)} className="dbx-ghost">Cancel</button>
          <button type="button" disabled={deletingAccount} onClick={confirmDeleteAccount} className="dbx-solid acx-danger">{deletingAccount ? "Deleting…" : "Delete permanently"}</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

