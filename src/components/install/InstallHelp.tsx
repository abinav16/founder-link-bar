import { ChevronDown } from "lucide-react";
import { CopyableCode } from "./InstallOptions";

function GuideItem({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="install-guide-item group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-sm font-medium text-foreground">
        <span>{title}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-5 text-[13px] leading-relaxed text-muted-foreground space-y-1.5">
        {children}
      </div>
    </details>
  );
}

/** Where to paste the code, spacing tips and troubleshooting. */
export function InstallHelp({ placement }: { placement: "top" | "bottom" }) {
  return (
    <>
      <GuideItem title="Where to paste it">
        <p><strong>Recommended:</strong> inside <code className="font-mono">&lt;head&gt;</code>. Works in <code className="font-mono">&lt;body&gt;</code> too.</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li><strong>Next.js</strong> — <code className="font-mono">app/layout.tsx</code> inside <code className="font-mono">&lt;head&gt;</code>, or <code className="font-mono">pages/_document.tsx</code>.</li>
          <li><strong>Astro</strong> — your top-level <code className="font-mono">Layout.astro</code> inside <code className="font-mono">&lt;head&gt;</code>.</li>
          <li><strong>WordPress</strong> — <code className="font-mono">header.php</code>, or a "header scripts" plugin.</li>
          <li><strong>Webflow</strong> — Project Settings → Custom Code → Head Code.</li>
          <li><strong>Framer</strong> — Site Settings → Custom Code → Head.</li>
          <li><strong>Plain HTML</strong> — anywhere inside <code className="font-mono">&lt;head&gt;</code>.</li>
        </ul>
      </GuideItem>

      <GuideItem title="The bar matches your site automatically">
        <p>The bar reads your site's background and text colors and blends itself in — including light and dark mode switches. Nothing to configure; the code above is all you need.</p>
      </GuideItem>

      {placement === "bottom" ? (
        <GuideItem title="Keep the bar clear of floating elements">
          <p>The widget is <strong>36px tall</strong> and pinned to the bottom of the page. The loader reserves that space for you, so no extra CSS is normally needed. If you have something else fixed to the bottom (cookie banner, chat bubble), lift it:</p>
          <div className="mt-2">
            <CopyableCode
              code={`/* Lift a bottom-fixed element above the bar */\n.my-chat-bubble { bottom: 36px; }`}
            />
          </div>
          <p className="mt-2 text-black/50">Your header needs no change with bottom placement.</p>
        </GuideItem>
      ) : (
        <GuideItem title="Keep your header from hiding behind the bar">
          <p>The widget is <strong>36px tall</strong> and pinned to the top of the page. Our loader tries to shift <code className="font-mono">fixed</code>/<code className="font-mono">sticky</code> headers automatically, but if yours still sits underneath, add this CSS as a manual fallback:</p>
          <div className="mt-2">
            <CopyableCode
              code={`/* Push a fixed/sticky header down */\nheader { top: 36px; }\n\n/* Or give the whole page breathing room */\nbody { padding-top: 36px; }`}
            />
          </div>
          <p className="mt-2 text-black/50">On mobile, if the page appears to "jump" once on load, that's the auto-shift kicking in — setting the padding yourself removes the jump.</p>
        </GuideItem>
      )}


      <GuideItem title="Troubleshooting">
        <ul className="list-disc space-y-1.5 pl-4">
          <li><strong>CSP blocks the script</strong> — add <code className="font-mono">script-src https://startupbar.co;</code> and <code className="font-mono">frame-src https://startupbar.co;</code>.</li>
          <li><strong>SPA routing</strong> — the loader re-mounts on <code className="font-mono">pushState</code>, no extra work needed.</li>
          <li><strong>Doesn't appear after deploy</strong> — hard-reload (Cmd/Ctrl + Shift + R) or purge your CDN cache.</li>
          <li><strong>Remove the widget</strong> — just delete the <code className="font-mono">&lt;script&gt;</code> tag. No account changes needed.</li>
          <li><strong>Still stuck?</strong> Email <a href="mailto:hello@startupbar.co" className="underline">hello@startupbar.co</a>.</li>
        </ul>
      </GuideItem>
    </>
  );
}
