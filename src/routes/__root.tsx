import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ChristmasTouch } from "@/components/ChristmasTouch";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import shareCard from "@/assets/startupbar-share-card.jpg.asset.json";

const SHARE_IMAGE = `https://startupbar.co${shareCard.url}`;

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { trackPageView } from "@/lib/analytics";
import { trackSiteVisit } from "@/lib/site-visit";
import { BackToTop } from "@/components/BackToTop";
import { NewsAsk } from "@/components/email/NewsAsk";
import { GoogleOneTap } from "@/components/GoogleOneTap";
import { startOpenAIMeasurement, measureOpenAIRegistration } from "@/lib/openai-measurement";
import { isFreshRegistration } from "@/lib/openai-registration";


function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <p className="mt-4 text-sm text-muted-foreground">This page doesn't exist.</p>
        <div className="mt-6">
          <Link to="/" className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">Go home</Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => { reportLovableError(error, { boundary: "tanstack_root_error_component" }); }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Something broke</h1>
        <p className="mt-2 text-sm text-muted-foreground">Try again or head home.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button onClick={() => { router.invalidate(); reset(); }} className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">Retry</button>
          <a href="/" className="inline-flex h-10 items-center rounded-md border border-input px-4 text-sm font-medium">Home</a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "StartupBar" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: SHARE_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:image", content: SHARE_IMAGE },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;1,500&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700&family=Lora:ital,wght@0,400;0,600;1,400&family=Caveat:wght@500;600&display=swap" },

    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Screenshot tools and some locked-down browsers have no WebSocket, and
            the database client throws without one, taking the whole page down.
            This stand-in just stays closed, so only live updates are lost. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if (!window.WebSocket) {
                window.WebSocket = function () {
                  var s = this; s.readyState = 3; s.close = s.send = function () {};
                  setTimeout(function () { if (s.onclose) s.onclose({ code: 1006, reason: '', wasClean: false }); }, 0);
                };
              }
            `,
          }}
        />
        <HeadContent />
        <script
          async
          src="https://www.googletagmanager.com/gtag/js?id=G-EKLMW549YK"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-EKLMW549YK', { send_page_view: false });
            `,
          }}
        />
        {/* Widget loader is injected client-side from RootComponent's useEffect
            so it runs after React hydration — otherwise its DOM mutations
            (shifting fixed/sticky elements) race hydration and force a
            client rerender that looks like the page loads twice. */}

      </head>
      <body suppressHydrationWarning>{children}<Scripts /></body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => startOpenAIMeasurement(), []);

  // Send GA pageviews + our own site-visit ping after each navigation settles,
  // so document.title (set by the route's head()) is already applied —
  // otherwise GA logs "(not set)". The site-visit ping runs on every route so
  // /auth, /apply, /pricing and /faq show up in the funnel, not just landings.
  useEffect(() => {
    const send = () => window.setTimeout(() => { trackPageView(); trackSiteVisit(); }, 0);
    send();
    const unsub = router.subscribe("onResolved", send);
    return unsub;
  }, [router]);




  // Inject the StartupBar widget after full hydration + a paint tick so its
  // DOM mutations (shifting fixed/sticky elements down by 36px, adding
  // scroll-padding to <html>, padding-top to <body>) don't race React's
  // progressive Suspense hydration and force subtrees to re-render — which
  // is what made the header look like it disappeared then loaded again.
  useEffect(() => {
    if (document.querySelector('script[data-startupbar-loader]')) return;
    let cancelled = false;
    const inject = () => {
      if (cancelled) return;
      if (document.querySelector('script[data-startupbar-loader]')) return;
      const s = document.createElement("script");
      s.src = "https://startupbar.co/widget/loader.js";
      s.setAttribute("data-startup-id", "0d2db708-f4e9-4b77-bd83-c446826c76b1");
      s.setAttribute("data-startupbar-loader", "1");
      s.async = true;
      document.head.appendChild(s);
    };
    const schedule = () => {
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
      if (ric) ric(inject, { timeout: 1500 });
      else window.setTimeout(inject, 800);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => { cancelled = true; };
  }, []);


  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();

      // First-sign-in welcome email. send-email now requires a Bearer token,
      // so we can't fire it from the signUp() call anymore (no session yet
      // with email confirmation on). Trigger it once per user on SIGNED_IN,
      // using localStorage as a "welcomed" flag.
      if (event === "SIGNED_IN" && session?.user) {
        if (isFreshRegistration(session.user)) void measureOpenAIRegistration(session.user.id);
        const key = `startupbar:welcomed:${session.user.id}`;
        try {
          if (typeof window !== "undefined" && !window.localStorage.getItem(key)) {
            window.localStorage.setItem(key, "1");
            const name = (session.user.user_metadata?.full_name as string | undefined) ?? "";
            supabase.functions
              .invoke("send-email", { body: { type: "welcome", data: { name } } })
              .catch(() => {
                // Non-fatal — clear the flag so we retry next sign-in.
                try { window.localStorage.removeItem(key); } catch { /* ignore */ }
              });
          }
        } catch { /* ignore */ }
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <ChristmasTouch />
      <BackToTop />
      <GoogleOneTap />
      <NewsAsk />
      <Toaster />
    </QueryClientProvider>
  );
}