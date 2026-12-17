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
