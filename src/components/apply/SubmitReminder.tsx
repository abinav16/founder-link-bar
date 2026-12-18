import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { barIsLive, runInstallCheck, type InstallCheck } from "@/lib/install-check";
import { installSnippet } from "@/lib/install-snippet";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  url: string;
  startupId: string;
  /** The button's words, e.g. "Submit application" or "Pay & submit". */
  action: string;
  /** Our own look at the site, while the popup is open, found the bar after all. */
  onFound: (check: InstallCheck) => void;
  onConfirm: () => void;
};

/** Before submitting without the bar: make sure the founder knows the code is what puts them live. */
export function SubmitReminder({ open, onOpenChange, name, url, startupId, action, onFound, onConfirm }: Props) {
  const [agreed, setAgreed] = useState(false);
  const [found, setFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const startup = name.trim() || "Your startup";

  // They may have added the code without pressing "Check now", so look once ourselves.
  useEffect(() => {
    if (!open) return;
    setAgreed(false); setFound(false); setCopied(false);
    let current = true;
    void runInstallCheck(url, { startupId }).then((check) => {
      if (!current || !barIsLive(check.status)) return;
      setFound(true);
      onFound(check);
    });
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function copy() {
    try { await navigator.clipboard.writeText(installSnippet(startupId)); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { /* The code is on the page behind this popup too. */ }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="asi gap-0 p-0">
        <div className="asi-stage" aria-hidden="true">
          <div className="asi-window">
            {found
              ? <div className="asi-bar"><b>STARTUPBAR</b><span><strong>{startup}</strong></span></div>
              : <div className="asi-slot">Your bar goes here</div>}
            <div className="asi-lines"><i /><i /><i /></div>
          </div>
        </div>
        <div className="asi-body">
          <DialogTitle className="asi-title">{found ? "Your bar is already there" : "You’ll go live once the code is on your site"}</DialogTitle>
          <DialogDescription className="asi-sub">
            {found
              ? <>We just found it on your site. Submit <strong>{startup}</strong> and we’ll review it within 24 hours.</>
              : <>We haven’t found the code on your site yet. You can submit <strong>{startup}</strong> now and paste it later. We’ll keep it on your dashboard and email it to you.</>}
          </DialogDescription>
          {!found && (
            <label className="asi-agree">
              <Checkbox checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} />
              <span>I understand my startup goes live only after I paste the code on my site.</span>
            </label>
          )}
          <button type="button" className="asi-submit" disabled={!found && !agreed} onClick={onConfirm}>{action}</button>
          {!found && (
            <button type="button" className="asi-copy" onClick={copy}>{copied ? <Check /> : <Copy />}<span aria-live="polite">{copied ? "Copied. Paste it inside <head>" : "Copy the code now"}</span></button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
