import { clickOfferActive, offerUsd, usd, type ClickPack } from "@/lib/checkout-plans";

/** A price today; during an offer the full price is struck through beside it. */
export function OfferPrice({ full }: { full: number }) {
  const now = offerUsd(full);
  if (!clickOfferActive() || now === full) return <>{usd(now)}</>;
  return <><s className="xmas-was" aria-label={`was ${usd(full)}`}>{usd(full)}</s> {usd(now)}</>;
}

export function ClickPrice({ pack }: { pack: ClickPack }) {
  return <OfferPrice full={pack.priceUsd} />;
}

/** Small label that says a price is the Christmas special. Renders nothing outside the offer. */
export function XmasTag({ className = "" }: { className?: string }) {
  if (!clickOfferActive()) return null;
  return <span className={`xmas-tag ${className}`}><span aria-hidden="true">🎄</span>Christmas special</span>;
}
