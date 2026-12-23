import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { StartupFavicon } from "@/components/StartupFavicon";
import { supabase } from "@/integrations/supabase/client";
import { isSupporterNow } from "@/lib/supporter-status";

const SHOWN = 6;
// StartupBar has its own listing, which would be an odd pick here.
const STARTUPBAR_SITE_ID = "0d2db708-f4e9-4b77-bd83-c446826c76b1";

/** A fresh random handful each time, so every live startup gets its turn. */
async function liveStartups() {
  const { data, error } = await supabase
    .from("startups")
    .select("id, name, description, website_url, logo_url, membership_mode, supporter_until")
    .eq("status", "approved")
    .neq("id", STARTUPBAR_SITE_ID);
  if (error) throw error;
  const list = [...(data ?? [])];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, SHOWN);
}

/** Old profile links land here. Says nothing about why the startup is gone. */
export function StartupNotFound() {
  const { data, isPending } = useQuery({
    queryKey: ["startup-not-found-picks"],
    queryFn: liveStartups,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl pb-10 pt-8 text-black sm:pb-16 sm:pt-16">
        <div className="text-center">
          <h1 className="mx-auto max-w-2xl text-[32px] font-semibold leading-[1.08] tracking-tight sm:text-5xl" style={{ fontFamily: "var(--font-display)" }}>
            This startup isn't in the network right now
          </h1>
          <p className="mt-4 text-[16px] text-black/60 sm:text-[17px]">These ones are. Have a look around.</p>
        </div>

        {(isPending || !!data?.length) && (
          <ul className="mt-9 grid gap-3 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3" aria-busy={isPending}>
            {isPending
              ? Array.from({ length: SHOWN }, (_, i) => (
                  <li key={i} aria-hidden="true" className="h-[132px] animate-pulse rounded-2xl bg-black/[0.04]" />
                ))
              : data!.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`/api/public/widget/click?id=${s.id}&source=profile`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${isSupporterNow(s) ? "nw-row-supporter " : ""}group flex h-full min-h-[132px] gap-3.5 rounded-2xl border border-black/[0.08] bg-white p-4 transition hover:border-black/20 hover:shadow-[0_12px_40px_rgba(0,0,0,0.07)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black sm:p-5`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/[0.08] bg-white">
                        <StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={36} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[16px] font-semibold leading-snug [overflow-wrap:anywhere]">{s.name}{isSupporterNow(s) && <span className="nw-supporter-tag">Supporter</span>}</span>
                        <span className="mt-1 block text-[14px] leading-relaxed text-black/60 [overflow-wrap:anywhere]">{s.description}</span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-black/35 transition group-hover:text-black" aria-hidden="true" />
                    </a>
                  </li>
                ))}
          </ul>
        )}

        <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:mt-12 sm:flex-row sm:items-center">
          <Link to="/network" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-black px-6 text-[15px] font-semibold text-white transition hover:bg-black/85">
            See the whole network <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to="/apply" className="inline-flex h-12 items-center justify-center rounded-full border border-black/15 bg-white px-6 text-[15px] font-semibold transition hover:border-black/35">
            Add your startup
          </Link>
        </div>
      </div>
    </DashboardLayout>
  );
}
