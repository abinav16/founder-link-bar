import { createFileRoute } from "@tanstack/react-router";
import { hasValidWidgetToken, readWidgetStats } from "@/lib/widget-stats.server";

const RESPONSE_HEADERS = { "Cache-Control": "no-store" };

export const Route = createFileRoute("/api/public/widget-stats")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const authorized = await hasValidWidgetToken(
          request.headers.get("x-widget-token"),
          process.env["WIDGET_TOKEN"],
        );

        if (!authorized) {
          return Response.json(
            { error: "Unauthorized" },
            { status: 401, headers: RESPONSE_HEADERS },
          );
        }

        try {
          // Public route files are client-reachable, so privileged access is
          // loaded only after the caller's shared token has been verified.
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const stats = await readWidgetStats(
            async () => {
              const { data, error } = await supabaseAdmin.auth.admin.listUsers({
                page: 1,
                perPage: 1,
              });
              if (error || !("total" in data) || typeof data.total !== "number") return null;
              return data.total;
            },
            async () => {
              const { count, error } = await supabaseAdmin
                .from("startups")
                .select("id", { count: "exact", head: true });
              return error ? null : count;
            },
          );

          return Response.json(stats, { headers: RESPONSE_HEADERS });
        } catch (error) {
          console.error("Widget stats query failed", error);
          return Response.json(
            { error: "Stats unavailable" },
            { status: 502, headers: RESPONSE_HEADERS },
          );
        }
      },
    },
  },
});
