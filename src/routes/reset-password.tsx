import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthCity } from "@/components/AuthCity";
import { PasswordField } from "@/components/PasswordField";
import { SiteHeader } from "@/components/SiteHeader";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "New password — StartupBar" },
      { name: "description", content: "Choose a new password for your StartupBar account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

/** Opened from the reset email, after /auth/callback has signed the person in. */
function ResetPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setEmail(data.user.email ?? "");
      else navigate({ href: "/auth?reset=expired", replace: true });
    });
  }, [navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { toast.error(error.message); setSaving(false); return; }
    toast.success("Your new password is saved.");
    navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div>
      <SiteHeader />
      <div className="au">
        <main className="au-side">
          {email !== null && (
            <div className="au-form">
              <h1>New password</h1>
              <p className="au-sub">{email ? <>For <strong>{email}</strong></> : "Choose a new password for your account."}</p>
              <form onSubmit={onSubmit} className="au-alone">
                <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
                <PasswordField label="New password" value={password} onChange={setPassword} isNew />
                <button type="submit" className="au-submit" disabled={saving}>
                  {saving ? <Loader2 className="animate-spin" aria-label="Please wait" /> : <>Save password<ArrowRight aria-hidden="true" /></>}
                </button>
              </form>
            </div>
          )}
        </main>
        <AuthCity />
      </div>
    </div>
  );
}
