import { useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Password box with a show/hide button, for the sign-in and new password pages. */
export function PasswordField({ label, value, onChange, isNew = false, aside }: { label: string; value: string; onChange: (value: string) => void; isNew?: boolean; aside?: ReactNode }) {
  const [show, setShow] = useState(false);
  return (
    <div className="au-field">
      <div className="au-field-top"><label htmlFor="au-password">{label}</label>{aside}</div>
      <input id="au-password" type={show ? "text" : "password"} required minLength={6} autoComplete={isNew ? "new-password" : "current-password"} placeholder={isNew ? "At least 6 characters" : "Your password"} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff /> : <Eye />}</button>
    </div>
  );
}
