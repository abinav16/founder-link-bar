import { createFileRoute } from "@tanstack/react-router";
import { CampaignStudio, type Section } from "@/components/campaign/CampaignStudio";

export const Route = createFileRoute("/advertise_/new")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { type?: Section; continue?: 1 } => {
    const t = s.type;
    return {
      ...(t === "banner" || t === "gold" || t === "newsletter" || t === "campaigns" ? { type: t } : {}),
      // Back from signing in on the way to payment.
      ...(Number(s.continue) === 1 ? { continue: 1 as const } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "New campaign — Advertise on StartupBar" },
      { name: "description", content: "Set up a banner ad, gold highlight or newsletter sponsorship on StartupBar." },
      { property: "og:title", content: "New campaign — StartupBar" },
      { property: "og:description", content: "Set up your StartupBar ad campaign." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdSetup,
});

function AdSetup() {
  const { type, continue: resume } = Route.useSearch();
  // Remount when a header or page link asks for another campaign type.
  return <CampaignStudio key={type ?? "any"} initialSection={type} continueToPay={resume === 1} />;
}
