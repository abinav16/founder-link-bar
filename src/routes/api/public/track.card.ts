import { createFileRoute } from "@tanstack/react-router";
import { isBotRequest } from "@/lib/bot-filter";
import { isLocalTraffic } from "@/lib/local-traffic";
import { recordSupporterCard } from "@/lib/supporter-card.server";

// One view of the Supporter card in the blog. Clicks are counted by the visit link itself.
export const Route = createFileRoute("/api/public/track/card")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json().catch(() => null);
        const id = String(body?.id ?? "");
        if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("bad", { status: 400 });
        if (!isBotRequest(request) && !isLocalTraffic(request)) await recordSupporterCard(id, false);
        return new Response(null, { status: 204 });
      },
    },
  },
});
