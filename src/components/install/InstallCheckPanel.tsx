import { CheckCircle2, Info, Loader2, RefreshCw } from "lucide-react";
import { barIsLive, type InstallCheck, type InstallCheckStatus } from "@/lib/install-check";
import { CopyableCode } from "./InstallOptions";

type Fix = { text: string; code?: string; tips?: string[] };

const FIXES: Partial<Record<InstallCheckStatus, Fix>> = {
  "not-found": {
    text: "Usually it just hasn't been published yet. A few things to look at:",
    tips: [
      "Publish your site after adding the code.",
      "The code should be on the exact address above, not only on another page.",
      "Keep it inside <head>, or at the top of <body>.",
      "If you use a CDN such as Cloudflare, clear its cache.",
    ],
  },
  commented: { text: "It sits inside a comment, so browsers skip it. Remove the <!-- before it and the --> after it, then publish and check again." },
  "wrong-id": { text: "There is a StartupBar on your site, but with the code of a different startup. Replace it with the code above, then publish and check again." },
  track: { text: 'It has data-mode="track", which is for Supporters and never shows the bar. Replace it with the code above, then publish and check again.' },
  csp: {
    text: "The code is there, but your Content Security Policy doesn't let it load. Add these lines to your policy, then publish and check again.",
    code: "script-src https://startupbar.co;\nframe-src  https://startupbar.co;",
  },
  "csp-frame": {
    text: "The code loads, but your Content Security Policy blocks the bar itself, so visitors see an empty frame. Add these lines to your policy, then publish and check again.",
    code: "script-src 'self' https://startupbar.co;\nframe-src  https://startupbar.co;\nimg-src    'self' data: https://www.google.com https://*.googleusercontent.com;",
  },
  "csp-img": {
    text: "Your Content Security Policy blocks images from other sites. You can leave it like this, or allow the logos with this line.",
    code: "img-src 'self' data: https://www.google.com https://*.googleusercontent.com;",
  },
  error: { text: "We couldn't open your site from here. Check the address and that the site is online. If it blocks automatic visits, that's fine: open your site once with the bar on it, and we'll notice it by itself." },
};

/** "Check now", what it found, and how to fix it. The same on the apply page and the dashboard. */
export function InstallCheckPanel({ url, check, onCheck, title, optional = false }: { url: string; check: InstallCheck; onCheck: () => void; title: string; optional?: boolean }) {
  const { status, message, help } = check;
  const checking = status === "checking";
  const fix = FIXES[status];
  return (
    <>
      <div className="install-verify-row">
        <div className="min-w-0">
          <h2>{title}{optional && <small>Optional</small>}</h2>
          <p className="break-words">We’ll look for it on <strong>{url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</strong></p>
        </div>
        <button type="button" onClick={onCheck} disabled={checking} className="install-verify-button">
          {checking ? <Loader2 className="animate-spin" /> : <RefreshCw />}{checking ? "Checking" : "Check now"}
        </button>
      </div>
      <div role="status" className="install-result-live">
        {status !== "idle" && !checking && (
          <div className="install-result" data-ok={barIsLive(status)}>
            {barIsLive(status) ? <CheckCircle2 /> : <Info />}
            <div className="min-w-0 flex-1">
              <strong>{message}</strong>
              {(help ?? fix?.text) && <p>{help ?? fix?.text}</p>}
              {fix?.tips && <ul>{fix.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>}
              {fix?.code && <CopyableCode label="Security policy" code={fix.code} />}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
