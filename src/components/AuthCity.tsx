import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { CameraCommand, CityStat } from "@/components/city/CityScene";
import { NoWebGLBoundary } from "@/components/city/NoWebGLBoundary";
import { getNetworkDashboard } from "@/lib/network-dashboard.functions";

const CityScene = lazy(() => import("@/components/city/CityScene"));
const STILL: CameraCommand = { kind: "reset", nonce: 0 };
const noop = () => {};
const compact = (n: number) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** The live Startup City beside the sign-in form. Phones skip it, so they never download the 3D scene. */
export function AuthCity() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 960px)");
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  const { data } = useQuery({ queryKey: ["city-preview"], queryFn: () => getNetworkDashboard({}), staleTime: 300_000, enabled: wide });
  const startups = data?.recentStartups ?? [];
  const stats = useMemo<CityStat[]>(() => data ? [
    { value: String(data.recentStartups.length), label: "Approved startups" },
    { value: compact(data.stats.totalImpressions), label: "Impressions" },
    { value: compact(data.stats.totalClicks), label: "Clicks" },
  ] : [], [data]);

  return (
    <aside className="au-city" aria-label="Startup City">
      {wide && startups.length > 0 && (
        <NoWebGLBoundary fallback={null}>
          <Suspense fallback={null}>
            <div className="au-scene" aria-hidden="true">
              <CityScene startups={startups} selectedId={null} onSelect={noop} autoRotate={false} command={STILL} stats={stats} />
            </div>
          </Suspense>
        </NoWebGLBoundary>
      )}
      <p className="au-bar"><b>STARTUPBAR</b><span>Founders sending each other visitors</span></p>
    </aside>
  );
}
