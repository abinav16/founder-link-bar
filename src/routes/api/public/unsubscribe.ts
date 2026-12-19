import { createFileRoute } from "@tanstack/react-router";
import { unsubscribeGet, unsubscribePost } from "@/lib/unsubscribe-request";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export const Route = createFileRoute("/api/public/unsubscribe")({
  server: {
    handlers: {
      OPTIONS: () => new Response(null, { status: 204, headers: cors }),
      GET: ({ request }) => unsubscribeGet(new URL(request.url).searchParams.get("token") ?? "", cors),
      POST: ({ request }) => unsubscribePost(request, new URL(request.url).searchParams.get("token") ?? "", cors),
    },
  },
});
