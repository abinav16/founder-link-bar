import { extractCountry } from "./ua";

export type VisitorPlace = { country: string | null; region: string | null; city: string | null };

const clean = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 80) : null);

/** Where a request came from, as Cloudflare reports it. State and city are missing when it doesn't know. */
export function visitorPlace(request: Request): VisitorPlace {
  const cf = (request as { cf?: { country?: unknown; region?: unknown; city?: unknown } }).cf;
  return {
    country: extractCountry(request) ?? clean(cf?.country),
    region: clean(cf?.region) ?? clean(request.headers.get("cf-region")),
    city: clean(cf?.city) ?? clean(request.headers.get("cf-ipcity")),
  };
}

/** "Chennai, Tamil Nadu, India", using whatever parts are known. */
export function placeLabel(p: VisitorPlace): string {
  let country = p.country;
  try { if (country) country = new Intl.DisplayNames(["en"], { type: "region" }).of(country) ?? country; } catch { /* keep the code */ }
  const parts = [...new Set([p.city, p.region, country].filter(Boolean))];
  return parts.length ? parts.join(", ") : "Unknown place";
}

/** True only when we know it wasn't Tamil Nadu. An Indian visit with no state stays unmarked. */
export function outsideTamilNadu(p: VisitorPlace): boolean {
  if (!p.country) return false;
  if (p.country !== "IN") return true;
  return p.region !== null && p.region.toLowerCase() !== "tamil nadu";
}
