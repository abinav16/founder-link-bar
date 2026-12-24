import { useState } from "react";
import { ArrowLeft, Check, Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { TimeWheel } from "@/components/apply/TimeWheel";
import { trackFunnel } from "@/lib/funnel";
import { DEFAULT_REMIND_HOURS, remindWhen } from "@/lib/remind-time";
import { LEAVE_REASONS, type LeaveReason } from "@/lib/sign-in-step";
import { XMAS_OFFER, clickOfferActive, supporterAfterTrial } from "@/lib/checkout-plans";
import { SUPPORTER_PRICE_USD, SUPPORTER_TRIAL_DAYS } from "@/lib/supporter";

type Props = {
  details: { startupId: string; name: string; url: string; desc: string; category: string; placement: "top" | "bottom" };
  /** They already picked the listing that needs no code. */
  noBar: boolean;
  onNoBar: () => void;
  onContinue: () => void;
  onClose: () => void;
};

/** One tap question after someone closes the sign in popup. Each answer leads somewhere useful, and it never blocks the form. */
export function WhyLeft({ details, noBar, onNoBar, onContinue, onClose }: Props) {
  const [view, setView] = useState<LeaveReason | "offer" | "price" | null>(null);
  function answer(reason: LeaveReason) {
    trackFunnel("apply_step", { moment: "auth_reason", reason, name: details.name, url: details.url });
    setView(reason);
  }
  function askOffer() {
    trackFunnel("apply_step", { moment: "auth_offer", name: details.name, url: details.url });
    setView(clickOfferActive() ? "offer" : "price");
  }

  return (
    <section className="nwa-float" aria-live="polite">
      <div className="nwa apw">
        {view === null && (
          <>
            <p><strong>What stopped you?</strong><span>One tap helps us make this easier.</span></p>
            <div className="apw-answers">
              {(Object.keys(LEAVE_REASONS) as LeaveReason[]).map((r) => <button key={r} type="button" onClick={() => answer(r)}>{LEAVE_REASONS[r]}</button>)}
            </div>
          </>
        )}

        {view === "code" && (noBar ? (
          <>
            <p><strong>You don’t have to</strong><span>You picked No Bar Supporter, so there’s no code to add. Just sign in and submit.</span></p>
            <div><button type="button" className="nwa-yes" onClick={onContinue}>Sign in</button></div>
          </>
        ) : (
          <>
            <p><strong>You can join without it</strong><span>No Bar Supporter lists you across the network with nothing on your site. It’s a paid plan, and the first {SUPPORTER_TRIAL_DAYS} days are free.</span></p>
            <div className="apw-stack">
              <button type="button" className="nwa-yes" onClick={onNoBar}>See No Bar Supporter</button>
              <button type="button" className="nwa-no" onClick={askOffer}>I’d consider it with an offer</button>
            </div>
          </>
        ))}

        {view === "offer" && (
          <>
            <p><strong>Good timing, there’s one on now</strong><span>It’s {XMAS_OFFER.pct}% off until 1 January: {supporterAfterTrial(SUPPORTER_PRICE_USD)}. The first {SUPPORTER_TRIAL_DAYS} days are still free.</span></p>
            <div className="apw-stack">
              <button type="button" className="nwa-yes" onClick={onNoBar}>Take the offer</button>
              <button type="button" className="nwa-no" onClick={() => setView("price")}>Still too much? Name your price</button>
            </div>
          </>
        )}

        {view === "price" && <NamePrice details={details} onClose={onClose} />}

        {view === "unsure" && (
          <>
            <p><strong>Here’s how it works</strong></p>
            <ol className="apw-how">
              <li><i>1</i>You add one line to your site.</li>
              <li><i>2</i>A small bar there shows other startups.</li>
              <li><i>3</i>Your startup shows on their sites, so their visitors find you.</li>
            </ol>
            <div>
              <button type="button" className="nwa-yes" onClick={onContinue}>Continue</button>
              <a className="nwa-no" href="/faq" target="_blank" rel="noopener">More answers</a>
            </div>
          </>
        )}

        {view === "later" && <Remind details={details} onClose={onClose} />}

        {view !== null && <button type="button" className="apw-back" aria-label="Back" onClick={() => setView(view === "price" && clickOfferActive() ? "offer" : view === "offer" || view === "price" ? "code" : null)}><ArrowLeft aria-hidden="true" /></button>}
        <button type="button" className="apw-x" aria-label="Close" onClick={onClose}><X aria-hidden="true" /></button>
      </div>
    </section>
  );
}

/** Returns what went wrong in plain words, or null when it worked. */
async function sendToUs(type: "apply-reminder" | "price-offer", data: object): Promise<string | null> {
  const general = "That didn’t go through. Please try again.";
  try {
    const { data: reply, error } = await supabase.functions.invoke("send-email", { body: { type, data } });
    if (!error && reply?.ok) return null;
    return reply?.error ?? (await (error as { context?: Response } | null)?.context?.json().catch(() => null))?.error ?? general;
  } catch { return general; }
}

function NamePrice({ details, onClose }: Pick<Props, "details" | "onClose">) {
  const [price, setPrice] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (state !== "idle") return;
    setError("");
    setState("sending");
    const problem = await sendToUs("price-offer", { ...details, email: email.trim(), price: Number(price) });
    if (problem) setError(problem);
    setState(problem ? "idle" : "sent");
  }

  if (state === "sent") {
    return (
      <>
        <p><strong>${price}? Bold. We like you already.</strong><span>Abinav will read this over a coffee and write back to {email.trim()}. A real person, no robots.</span></p>
        <div><button type="button" className="nwa-yes" onClick={onClose}>Enjoy the coffee</button></div>
      </>
    );
  }
  return (
    <form onSubmit={send}>
      <p><strong>What feels fair for a year?</strong><span>No wrong answers. We read every one.</span></p>
      <label className="apw-price"><span aria-hidden="true">$</span><input type="text" inputMode="numeric" pattern="[1-9][0-9]{0,2}" title="A price from 1 to 999" required maxLength={3} autoComplete="off" aria-label="Your price for a year, in US dollars" placeholder="200" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").replace(/^0+/, ""))} /><em>a year</em></label>
      <input type="email" required autoComplete="email" inputMode="email" aria-label="Your email" placeholder="you@startup.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button type="submit" className="nwa-yes" disabled={state === "sending"}>{state === "sending" ? <Loader2 className="animate-spin" aria-label="Sending" /> : "Send my price"}</button>
      {error && <p className="apw-error" role="alert">{error}</p>}
    </form>
  );
}

function Remind({ details, onClose }: Pick<Props, "details" | "onClose">) {
  const [hours, setHours] = useState(DEFAULT_REMIND_HOURS);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | string>("idle");
  const [error, setError] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (state !== "idle") return;
    setError("");
    setState("sending");
    const problem = await sendToUs("apply-reminder", { ...details, email: email.trim(), hours });
    if (problem) { setError(problem); setState("idle"); return; }
    trackFunnel("apply_step", { moment: "auth_reminder", name: details.name, url: details.url });
    setState(remindWhen(hours));
  }

  if (state !== "idle" && state !== "sending") {
    return (
      <>
        <p><strong>See you {state}</strong><span>We’ll send one email to {email.trim()} with your details filled in.</span></p>
        <div><button type="button" className="nwa-yes" onClick={onClose}><Check aria-hidden="true" />Done</button></div>
      </>
    );
  }
  return (
    <form onSubmit={send}>
      <p><strong>When should we remind you?</strong></p>
      <TimeWheel value={hours} onChange={setHours} />
      <p className="apw-when">We’ll email you {remindWhen(hours)}.</p>
      <input type="email" required autoComplete="email" inputMode="email" aria-label="Your email" placeholder="you@startup.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button type="submit" className="nwa-yes" disabled={state === "sending"}>{state === "sending" ? <Loader2 className="animate-spin" aria-label="Saving" /> : "Remind me"}</button>
      {error && <p className="apw-error" role="alert">{error}</p>}
    </form>
  );
}
