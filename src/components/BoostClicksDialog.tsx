import { useEffect, useRef, useState } from "react";
import type React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Loader2, MousePointerClick, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CLICK_PACKS, clickOfferActive, packPriceUsd, perClick, usd, XMAS_OFFER } from "@/lib/checkout-plans";
import { ClickPrice } from "@/components/ClickPrice";
import { confirmOrderPayment, createBoostCheckout, getMyClickBoosts } from "@/lib/checkout-order.functions";

const BOOSTS_KEY = ["my-click-boosts"];

/** Handles the return from a click-pack checkout once per page. */
function useBoostReturn() {
  const qc = useQueryClient();
  useEffect(() => {
    const url = new URL(window.location.href);
    const pid = url.searchParams.get("payment_id");
    if (!pid || url.searchParams.get("boost") !== "1") return;
    url.searchParams.delete("payment_id");
    url.searchParams.delete("boost");
    window.history.replaceState(null, "", url.toString());
    confirmOrderPayment({ data: { paymentId: pid } }).then((r) => {
      if (r.status === "paid") toast.success("Payment received. Your clicks are on their way and you're now featured.");
      else if (r.status === "pending") toast("Payment is processing. Your clicks start as soon as it clears.");
      else toast.error("We couldn't confirm that payment yet. If you were charged, it will appear shortly.");
      qc.invalidateQueries({ queryKey: BOOSTS_KEY });
    });
  }, [qc]);
}

export function BoostClicksButton({ startupId, startupName }: { startupId: string; startupName: string }) {
  const [open, setOpen] = useState(false);
  const [clicks, setClicks] = useState(500);
  const [busy, setBusy] = useState(false);
  const groupRef = useRef<HTMLDivElement>(null);
  const offer = clickOfferActive();
  const chosen = CLICK_PACKS.find((p) => p.clicks === clicks) ?? CLICK_PACKS[0];
  useBoostReturn();

  // Arrow keys move between packs, like any radio group.
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = (CLICK_PACKS.indexOf(chosen) + step + CLICK_PACKS.length) % CLICK_PACKS.length;
    setClicks(CLICK_PACKS[i].clicks);
    requestAnimationFrame(() => groupRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[i]?.focus());
  };
  const { data: boosts = [] } = useQuery({ queryKey: BOOSTS_KEY, queryFn: () => getMyClickBoosts(), staleTime: 30_000 });
  const active = boosts.filter((b) => b.startup_id === startupId);
  const bought = active.reduce((s, b) => s + b.clicks_purchased, 0);
  const done = active.reduce((s, b) => s + b.clicks_delivered, 0);

  const pay = async () => {
    setBusy(true);
    try {
      const ret = new URL(window.location.href);
      ret.search = "";
      ret.searchParams.set("boost", "1");
      const r = await createBoostCheckout({ data: { startupId, clicks, returnUrl: ret.toString() } });
      if (r.ok) { window.location.href = r.paymentLink; return; }
      toast.error(r.reason === "addons_unavailable" ? "Click packs aren't available right now." : "Couldn't start checkout. Please try again.");
    } catch {
      toast.error("Couldn't start checkout. Please try again.");
    }
    setBusy(false);
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
      {bought > 0 && (
        <span className="boost-progress">
          <span>{done.toLocaleString()} of {bought.toLocaleString()} clicks</span>
          <i><b style={{ width: `${Math.min(100, (done / bought) * 100)}%` }} /></i>
        </span>
      )}
      <button type="button" className="boost-btn" onClick={(e) => { e.stopPropagation(); setOpen(true); }}>
        {bought > 0 ? "Add clicks" : "Get guaranteed clicks"}
        <span aria-hidden="true">{bought > 0 ? <Plus /> : <ArrowRight />}</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="bcd max-h-[calc(100dvh-24px)] gap-0 overflow-y-auto rounded-[28px] p-0 sm:max-w-[480px]"
          onOpenAutoFocus={(e) => { e.preventDefault(); groupRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus(); }}
        >
          <DialogHeader className="bcd-head text-left">
            <span className="bcd-eyebrow"><MousePointerClick aria-hidden="true" />Guaranteed clicks</span>
            <DialogTitle className="bcd-title">More visitors for {startupName}</DialogTitle>
            <DialogDescription className="bcd-sub">
              Pay once. Your startup gets priority in the bar on member sites and a featured card on the Network page until every click arrives.
            </DialogDescription>
          </DialogHeader>
          {offer && (
            <p className="bcd-xmas"><span aria-hidden="true">🎄</span><span><b>Christmas special:</b> every pack is 50% off until 1 January. Code {XMAS_OFFER.code} is applied for you.</span></p>
          )}
          <div ref={groupRef} className="bcd-packs" role="radiogroup" aria-label="Click pack" onKeyDown={onKey}>
            {CLICK_PACKS.map((p) => {
              const sel = p.clicks === clicks;
              return (
                <button key={p.clicks} type="button" role="radio" aria-checked={sel} tabIndex={sel ? 0 : -1} onClick={() => setClicks(p.clicks)} className="bcd-pack">
                  <i className="bcd-radio" aria-hidden="true" />
                  <span className="bcd-pack-main">
                    <strong>{p.clicks.toLocaleString()} clicks{p.popular && <em className="bcd-flag">Most chosen</em>}</strong>
                    <small>${perClick(p).toFixed(2)} per click</small>
                  </span>
                  <span className="bcd-pack-price"><ClickPrice pack={p} /></span>
                </button>
              );
            })}
          </div>
          <div className="bcd-foot">
            <Button type="button" onClick={pay} disabled={busy} className="bcd-pay">
              {busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : <><span>Pay {usd(packPriceUsd(chosen))} once</span><span className="bcd-pay-arrow" aria-hidden="true"><ArrowRight /></span></>}
            </Button>
            <p className="bcd-note"><ShieldCheck aria-hidden="true" />Only real, bot-filtered clicks count. No subscription.</p>
          </div>
        </DialogContent>
      </Dialog>
    </span>
  );
}
