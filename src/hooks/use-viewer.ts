import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** The signed-in user's id: `undefined` while checking, `null` when signed out. */
export function useViewerId(): string | null | undefined {
  const [id, setId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setId(data.session?.user.id ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setId(session?.user.id ?? null));
    return () => subscription.unsubscribe();
  }, []);
  return id;
}
