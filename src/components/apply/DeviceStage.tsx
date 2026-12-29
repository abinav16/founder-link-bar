import { Laptop as LaptopIcon, Smartphone } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CheckoutPlan } from "@/lib/checkout-plans";
import { findPack } from "@/lib/checkout-plans";
import { useAudience } from "./PlanPicker";
import { DesktopNetworkMock, MobileNetworkMock } from "./NetworkMocks";
import { previewSlides, type PreviewFocus, type PreviewSlide } from "@/lib/apply-preview-slides";
import { NewsletterPreview } from "./NewsletterPreview";
import { Laptop, LaptopSlide, Phone, PhoneSlide } from "./DeviceFrames";
import { Button } from "@/components/ui/button";

/** Keeps the preview in view, just under the header, while the form scrolls. */
export function StageRail({ children }: { children: ReactNode }) {
  const [top, setTop] = useState<number | null>(null);
  useLayoutEffect(() => {
    const header = document.querySelector(".site-top") ?? document.querySelector(".site-header");
    if (!header) return;
    const measure = () => setTop(Math.round(Math.max(0, header.getBoundingClientRect().bottom) + 20));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    const t = window.setTimeout(measure, 800);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.clearTimeout(t); window.removeEventListener("resize", measure); };
  }, []);
  return (
    <div className="apply-stage-rail" style={top != null ? { top, height: `min(640px, calc(100dvh - ${top + 20}px))` } : undefined}>
      {children}
    </div>
  );
}

type SlideId = PreviewSlide;
const SLIDE_LABEL: Record<SlideId, string> = {
  site: "Your site", network: "Network overview", list: "Network list", leaderboard: "Leaderboard", digest: "Sunday digest",
};

export function DeviceStage({
  laptop, mobile, name, desc, url, placement, plan, focus, appOnly = false,
}: {
  laptop: ReactNode; mobile: ReactNode; name: string; desc: string; url: string; placement: "top" | "bottom"; plan: CheckoutPlan; focus?: PreviewFocus; appOnly?: boolean;
}) {
  const featured = plan.base === "clicks";
  const supporter = plan.base === "supporter";
  const newsletter = !!plan.newsletter && !supporter;
  const pack = findPack(plan.clicks);
  const audience = useAudience().data ?? 0;
  const displayName = name.trim() || "Your Startup";
  const displayDesc = desc.trim() || "Your one liner goes here";

  const slides = useMemo(() => previewSlides(plan, focus), [plan.base, plan.newsletter, focus]);
  const slideKey = slides.join(",");

  const [selectedSlide, setActive] = useState<SlideId>(() => slides[0]);
  const active = slides.includes(selectedSlide) ? selectedSlide : slides[0];
  const [paused, setPaused] = useState(false);
  // Jump to the newest showcase when an option is turned on.
  const prev = useRef({ featured, newsletter });
  useEffect(() => {
    if (featured && !prev.current.featured) setActive("network");
    else if (newsletter && !prev.current.newsletter) setActive("digest");
    else if (!slides.includes(selectedSlide)) setActive(slides[0]);
    prev.current = { featured, newsletter };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slideKey]);
  useEffect(() => {
    if (slides.length < 2 || paused) return;
    const t = window.setTimeout(() => {
      setActive((a) => slides[(slides.indexOf(a) + 1) % slides.length]);
    }, 4200);
    return () => window.clearTimeout(t);
  }, [active, slides, paused]);

  const caption = appOnly
    ? { e: "Your app", t: "Your app, on every member site.", s: "People see it while browsing. One tap opens their app store." }
    : supporter
    ? { e: "No Bar Supporter", t: "Your site stays untouched.", s: "Listed across the network. Nothing added to your pages." }
    : active === "digest"
      ? { e: "Sunday digest", t: "First thing in every inbox.", s: `Your sponsor card leads the email to ${audience ? audience.toLocaleString() : "every"} founders.` }
      : active !== "site" && featured
        ? { e: "Guaranteed clicks", t: "Stand out across the network.", s: `Gold highlights on your Network and Leaderboard listings, plus priority in the bar until ${pack?.clicks.toLocaleString() ?? ""} real clicks arrive.` }
        : { e: "Network listing", t: "One bar. Every member site.", s: "Your startup rotates across the network on desktop and mobile." };

  const [device, setDevice] = useState<"laptop" | "phone">("laptop");
  // On a phone the phone preview is the one that reads well, so start there.
  useEffect(() => { if (window.matchMedia("(max-width: 639px)").matches) setDevice("phone"); }, []);

  const you = { name: displayName, desc: displayDesc, url };
  const heading = active === "digest" ? "Sunday newsletter" : active === "site" ? (appOnly ? "On a founder’s site" : supporter ? "No Bar Supporter" : "Network listing") : "Guaranteed clicks";

  return (
    <div className="stage" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="stage-head">
        <h2 aria-live="polite">{heading}</h2>
        <div className="stage-switch" role="group" aria-label="Preview device">
          <button type="button" aria-pressed={device === "laptop"} onClick={() => setDevice("laptop")}><LaptopIcon /> Desktop</button>
          <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")}><Smartphone /> Phone</button>
        </div>
      </div>

      <div className="stage-view" data-device={device} data-end={active === "site" && placement === "bottom" ? "bottom" : "top"}>
        <div className="stage-scene is-laptop" aria-hidden={device !== "laptop"}>
          <Laptop>
            <LaptopSlide on={active === "site"} width={720}>{laptop}</LaptopSlide>
            {featured && (["network", "list", "leaderboard"] as const).map((pg) => (
              <LaptopSlide key={pg} on={active === pg} width={1120}><DesktopNetworkMock page={pg} you={you} /></LaptopSlide>
            ))}
            {newsletter && <LaptopSlide on={active === "digest"} width={800}><NewsletterPreview name={name} desc={desc} url={url} date={plan.newsletterDate} /></LaptopSlide>}
          </Laptop>
        </div>
        <div className="stage-scene is-phone" aria-hidden={device !== "phone"}>
          <Phone>
            <PhoneSlide on={active === "site"}>{mobile}</PhoneSlide>
            {featured && (["network", "list", "leaderboard"] as const).map((pg) => (
              <PhoneSlide key={pg} on={active === pg}><MobileNetworkMock page={pg} you={you} /></PhoneSlide>
            ))}
            {newsletter && <PhoneSlide on={active === "digest"}><NewsletterPreview mobile name={name} desc={desc} url={url} date={plan.newsletterDate} /></PhoneSlide>}
          </Phone>
        </div>
      </div>

      <div className="stage-foot">
        <div className={`stage-tabs ${slides.length > 1 ? "is-on" : ""}`} role="tablist" aria-label="Preview screens">
          {slides.map((s) => (
            <Button variant="ghost" key={s} type="button" role="tab" aria-selected={active === s} className={active === s ? "is-on" : ""} onClick={() => setActive(s)}>
              {SLIDE_LABEL[s]}
            </Button>
          ))}
        </div>
        <div className="stage-caption">
          <div key={caption.t} className="stage-caption-inner">
            <p className="stage-title">{caption.t}</p>
            <p className="stage-sub">{caption.s}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
