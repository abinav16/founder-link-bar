import { useState } from "react";
import { Check, Code2, Copy } from "lucide-react";

type InstallStatus = "checking" | "live" | "disconnected" | "unknown";

/** The embed script. Folded away once the bar is live, since it is only needed once. */
export function ScriptCard({ snippet, status, approved, supporter, copied, onCopy, onCheck }: {
  snippet: string;
  status: InstallStatus;
  approved: boolean;
  supporter: boolean;
  copied: boolean;
  onCopy: () => void;
  onCheck: () => void;
}) {
  const [open, setOpen] = useState(false);
  const title = status === "live"
    ? (supporter ? "Analytics is live on your site" : "The bar is live on your site")
    : (supporter ? "Analytics script (optional)" : "Embed script");
  const hint = !approved
    ? "Fix the issue above and resubmit to use your script."
    : status === "checking" ? "Checking your site…"
    : status === "live" ? "Nothing to do here. Copy the script again if you move or rebuild your site."
    : supporter ? "Paste it once in the head of your site to unlock your visitor map. Your visitors see nothing."
    : status === "disconnected" ? "We can't find the script on your site. Paste it once in the head, publish, then check again."
    : "Paste it once in the head of your site.";
  return (
    <section className="dbx-card dbx-script" aria-label="Embed script">
      <div className="dbx-script-row">
        <span className="dbx-script-icon" data-live={status === "live"}>{status === "live" ? <Check /> : <Code2 />}</span>
        <div>
          <h2>{title}</h2>
          <p role="status">{hint}</p>
        </div>
        <div className="dbx-script-actions">
          {approved && status === "disconnected" && <button type="button" className="dbx-ghost" onClick={onCheck}>Check again</button>}
          <button type="button" className="dbx-ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide code" : "Show code"}</button>
          <button type="button" className="dbx-solid" onClick={onCopy} disabled={!approved}>{copied ? <Check /> : <Copy />}{copied ? "Copied" : "Copy script"}</button>
        </div>
      </div>
      {open && <pre tabIndex={0}><code>{snippet}</code></pre>}
    </section>
  );
}
