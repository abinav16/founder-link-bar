import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, LogOut, Settings } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { McpAnnouncement } from "@/components/McpAnnouncement";
import { cn } from "@/lib/utils";

const LINKS = [
  { to: "/network", label: "Network" },
  { to: "/leaderboard", label: "Leaderboard" },
  { to: "/startupbid", label: "StartupBid" },
  { to: "/advertise", label: "Advertise" },
  { to: "/pricing", label: "Pricing" },
  { to: "/blog", label: "Blog" },
  { to: "/apply", label: "Apply" },
] as const;

/** The two ways into advertising, each with a small picture of what it leads to. */
function AdvertiseCards({ onPick }: { onPick: () => void }) {
  return (
    <>
      <Link to="/advertise" className="sh-card" onClick={onPick}>
        <span className="sh-pic is-spots" aria-hidden="true"><i /><i /><i /><i /></span>
        <strong>See every spot <ArrowRight aria-hidden="true" /></strong>
        <small>Banners, the newsletter and guaranteed clicks</small>
      </Link>
      <Link to="/advertise/new" className="sh-card is-dark" onClick={onPick}>
        <span className="sh-pic is-new" aria-hidden="true"><i /><b /><b /><em /></span>
        <strong>Create a campaign <ArrowRight aria-hidden="true" /></strong>
        <small>Add your artwork and see it in place</small>
      </Link>
    </>
  );
}

/** hideJoin: on a page that already signs people in, "Join free" would only lead them away. */
export function SiteHeader({ children, hideJoin = false }: { children?: ReactNode; hideJoin?: boolean }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [advertiseOpen, setAdvertiseOpen] = useState(false);

  const isActive = (to: string) => pathname === to || pathname.startsWith(`${to}/`);

  // One soft pill rests on the current page and follows the pointer along the links.
  const navRef = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const movePill = useCallback((target?: HTMLElement | null) => {
    const el = target ?? navRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    setPill(el?.offsetWidth ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, []);

  useEffect(() => {
    setAdvertiseOpen(false);
    setMenuOpen(false);
    movePill();
    const nav = navRef.current;
    if (!nav) return;
    const observer = new ResizeObserver(() => movePill());
    observer.observe(nav);
    return () => observer.disconnect();
  }, [pathname, movePill]);

  useEffect(() => {
    if (!advertiseOpen && !menuOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest("[data-advertise-menu]")) setAdvertiseOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setAdvertiseOpen(false);
      setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [advertiseOpen, menuOpen]);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setAuthed(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setAuthed(!!session));
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      subscription.unsubscribe();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
    setAuthed(false);
    void navigate({ to: "/" });
  }

  const closeAll = () => { setAdvertiseOpen(false); setMenuOpen(false); };

  return (
    <div className="site-top">
      <header className={cn("site-header", (scrolled || menuOpen) && "is-raised")} suppressHydrationWarning>
        <div className="sh-row">
          <Link to="/" className="sh-logo"><i aria-hidden="true" />StartupBar</Link>

          <nav ref={navRef} aria-label="Main navigation" className="sh-nav" onMouseLeave={() => movePill()}>
            <span className="sh-pill" data-on={!!pill} style={pill ? { transform: `translateX(${pill.x}px)`, width: pill.w } : undefined} aria-hidden="true" />
            {LINKS.map(({ to, label }) => to === "/advertise" ? (
              <div
                key={to}
                data-advertise-menu
                data-active={isActive(to)}
                className="sh-drop"
                onMouseEnter={(event) => { movePill(event.currentTarget); setAdvertiseOpen(true); }}
                onMouseLeave={() => setAdvertiseOpen(false)}
                onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setAdvertiseOpen(false); }}
              >
                <button
                  type="button"
                  className="sh-link"
                  aria-expanded={advertiseOpen}
                  aria-controls="advertise-options"
                  // The pointer has already opened the menu by hovering, so a click only toggles for keyboard and touch.
                  onClick={(event) => setAdvertiseOpen(event.detail ? true : !advertiseOpen)}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowDown") return;
                    event.preventDefault();
                    setAdvertiseOpen(true);
                    const box = event.currentTarget.parentElement;
                    requestAnimationFrame(() => box?.querySelector("a")?.focus());
                  }}
                >
                  {label}<ChevronDown aria-hidden="true" />
                </button>
                {advertiseOpen && <div id="advertise-options" className="sh-panel"><div><AdvertiseCards onPick={closeAll} /></div></div>}
              </div>
            ) : (
              <Link key={to} to={to} className="sh-link" data-active={isActive(to)} onMouseEnter={(event) => movePill(event.currentTarget)}>{label}</Link>
            ))}
          </nav>

          <div className="sh-actions">
            {authed === true && (
              <>
                <Link to="/account" className="sh-icon" aria-label="Account settings" title="Account settings"><Settings /></Link>
                <button type="button" className="sh-icon" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut /></button>
                <Link to="/dashboard" className="sh-cta">Dashboard</Link>
              </>
            )}
            {authed === false && !hideJoin && (
              <>
                <Link to="/auth" className="sh-signin">Sign in</Link>
                <Link to="/apply" className="sh-cta">Join free</Link>
              </>
            )}
            <button type="button" className="sh-burger" data-open={menuOpen} onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="site-mobile-menu"><i /><i /></button>
          </div>
        </div>

        {menuOpen && (
          <nav id="site-mobile-menu" aria-label="Mobile navigation" className="sh-mobile">
            {LINKS.filter(({ to }) => to !== "/advertise").map(({ to, label }) => (
              <Link key={to} to={to} className="sh-big" data-active={isActive(to)} onClick={closeAll}>{label}<ArrowRight aria-hidden="true" /></Link>
            ))}
            <p>Advertise</p>
            <div className="sh-mobile-cards"><AdvertiseCards onPick={closeAll} /></div>
            <div className="sh-mobile-foot">
              {authed ? (
                <>
                  <Link to="/account" onClick={closeAll}><Settings aria-hidden="true" />Account</Link>
                  <button type="button" onClick={signOut}><LogOut aria-hidden="true" />Sign out</button>
                </>
              ) : !hideJoin && <Link to="/auth" onClick={closeAll}>Sign in</Link>}
            </div>
          </nav>
        )}
        {children}
      </header>
      <McpAnnouncement />
    </div>
  );
}
