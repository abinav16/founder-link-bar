import { createFileRoute } from "@tanstack/react-router";
import {
  countSignupsInWindow,
  hasValidWidgetToken,
  istDayWindowUtc,
  readWidgetStats,
} from "@/lib/widget-stats.server";
import { HEARTBEAT_PROOF_WINDOW_MS } from "@/lib/widget-install-evidence";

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
          const countStartups = async (status?: "approved" | "pending" | "rejected") => {
            let query = supabaseAdmin.from("startups").select("id", { count: "exact", head: true });
            if (status) query = query.eq("status", status);
            const { count, error } = await query;
            return error ? null : count;
          };

          const stats = await readWidgetStats({
            users: async () => {
              const { data, error } = await supabaseAdmin.auth.admin.listUsers({
                page: 1,
                perPage: 1,
              });
              if (error || !("total" in data) || typeof data.total !== "number") return null;
              return data.total;
            },
            startups: () => countStartups(),
            approved_startups: () => countStartups("approved"),
            pending_startups: () => countStartups("pending"),
            rejected_startups: () => countStartups("rejected"),
            active_widgets: async () => {
              const visibleSince = new Date(Date.now() - HEARTBEAT_PROOF_WINDOW_MS).toISOString();
              const { count, error } = await supabaseAdmin
                .from("startups")
                .select("id", { count: "exact", head: true })
                .eq("status", "approved")
                .eq("widget_currently_visible", true)
                .gte("widget_last_heartbeat_at", visibleSince);
              return error ? null : count;
            },
            signups_today: async () => {
              const dayWindow = istDayWindowUtc(new Date());
              return countSignupsInWindow(async (page, perPage) => {
                const { data, error } = await supabaseAdmin.auth.admin.listUsers({
                  page,
                  perPage,
                });
                if (error || !data) return null;
                const users = Array.isArray(data.users)
                  ? data.users.map((user) => ({
                      created_at: typeof user.created_at === "string" ? user.created_at : null,
                    }))
                  : [];
                const total =
                  "total" in data && typeof data.total === "number" ? data.total : null;
                return { users, total };
              }, dayWindow);
            },
          });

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
