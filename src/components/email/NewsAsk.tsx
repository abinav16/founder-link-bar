import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getMyEmailPreferences, setMyEmailTopic } from "@/lib/email-preferences.functions";
import { shouldAskNews } from "@/lib/email-preferences";

type CardProps = { said: "yes" | null; busy: boolean; onAnswer: (yes: boolean) => void };

/** The question itself, shared by the one time card and the link in the weekly email. */
export function NewsAskCard({ said, busy, onAnswer }: CardProps) {
  return (
    <section className="nwa" aria-live="polite">
      {said === "yes" ? (
        <p className="nwa-done"><i><Check aria-hidden="true" /></i><span><strong>You’re in.</strong> You can stop anytime in your account, under Emails.</span></p>
      ) : (
        <>
          <p><strong>Get offers and news from StartupBar?</strong><span>Discounts, new features and founder stories, now and then.</span></p>
          <div>
            <button type="button" className="nwa-yes" disabled={busy} onClick={() => onAnswer(true)}>Yes, send me offers</button>
            <button type="button" className="nwa-no" disabled={busy} onClick={() => onAnswer(false)}>No thanks</button>
          </div>
        </>
      )}
    </section>
  );
}

/** Pages where it would get in the way, or that already ask. */
const QUIET = /^\/(apply|auth|admin|u\/|widget|reset-password|\.lovable|account)/;
const seenKey = (userId: string) => `startupbar:news-asked:${userId}`;
const wasSeen = (userId: string) => { try { return !!localStorage.getItem(seenKey(userId)); } catch { return true; } };
const markSeen = (userId: string) => { try { localStorage.setItem(seenKey(userId), "1"); } catch { /* wasSeen then says yes, so it stays hidden. */ } };

/**
 * One small card for signed in people, on any page. It shows once per browser:
 * ignored counts as seen, and an answer is saved to their account for every device.
 */
export function NewsAsk() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const quiet = QUIET.test(path);
  const [userId, setUserId] = useState<string | null>(null);
  const [state, setState] = useState<"hidden" | "asking" | "yes">("hidden");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      if (!session) setState("hidden");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId || quiet || wasSeen(userId)) return;
    let current = true;
    // Let the page settle first.
    const timer = window.setTimeout(() => {
      getMyEmailPreferences().then((p) => {
        if (!current) return;
        if (shouldAskNews(p)) setState("asking"); else markSeen(userId);
      }, () => {});
    }, 1500);
    return () => { current = false; window.clearTimeout(timer); };
  }, [userId, quiet]);

  // Moving to another page without answering is an answer too. It never follows them around.
  useEffect(() => {
    if (userId && wasSeen(userId)) setState("hidden");
  }, [path, userId]);

  const showing = state !== "hidden" && !quiet;
  useEffect(() => {
    if (!showing || !userId) return;
    // On screen for a few seconds counts as asked, even with no answer.
    const timer = window.setTimeout(() => { if (state === "yes") setState("hidden"); else markSeen(userId); }, state === "yes" ? 5000 : 3000);
    return () => window.clearTimeout(timer);
  }, [showing, state, userId]);

  async function answer(yes: boolean) {
    if (!userId) return;
    markSeen(userId);
    setBusy(true);
    try {
      await setMyEmailTopic({ data: { topic: "news", on: yes, source: "account" } });
      setState(yes ? "yes" : "hidden");
    } catch {
      // A "no" that didn't save still closes. A "yes" is worth another try.
      if (yes) toast.error("That didn’t save. Please try again."); else setState("hidden");
    } finally { setBusy(false); }
  }

  if (!showing) return null;
  return <div className="nwa-float"><NewsAskCard said={state === "yes" ? "yes" : null} busy={busy} onAnswer={(yes) => void answer(yes)} /></div>;
}
