import { Check, Loader2 } from "lucide-react";
import { InstallCheckPanel } from "@/components/install/InstallCheckPanel";
import { InstallHelp } from "@/components/install/InstallHelp";
import { InstallOptions } from "@/components/install/InstallOptions";
import type { InstallCheck } from "@/lib/install-check";

type Props = {
  startup: { id: string; name: string; website_url: string; widget_placement?: string | null };
  /** The bar was seen on the site, so the rest is up to us. */
  ready: boolean;
  supporter: boolean;
  check: InstallCheck;
  onCheck: () => void;
};

/** Where an application stands, and the one thing left to do. Replaces itself once the bar is seen. */
export function ApplicationCard({ startup, ready, supporter, check, onCheck }: Props) {
  const placement = startup.widget_placement === "bottom" ? "bottom" : "top";
  const at = ready ? 2 : 1;
  const steps = ["Details sent", ...(supporter ? ["Membership started"] : ["Bar on your site"]), "We review it", "You're live"];
  return (
    <section className="apc" aria-label="Your application">
      <div className="apc-head" data-ready={ready}>
        <h2>{ready ? <>You’re in review.</> : <>One step left:<br />add the bar to your site.</>}</h2>
        <p>
          {ready
            ? supporter
              ? `We’ll look at ${startup.name} within 24 hours and email you as soon as it’s live.`
              : `We found the bar on your site. We’ll look at ${startup.name} within 24 hours and email you as soon as it’s live.`
            : `${startup.name} is saved. Add the bar whenever you’re ready, and we’ll start the review as soon as we see it.`}
        </p>
        <ol>
          {steps.map((label, i) => {
            const state = i < at ? "done" : i === at ? "now" : "next";
            return (
              <li key={label} data-state={state} aria-current={state === "now" ? "step" : undefined}>
                <b aria-hidden="true">{state === "done" && <Check />}</b>
                <span>{label}<span className="sr-only">{state === "done" ? ", done" : state === "now" ? ", current step" : ""}</span></span>
              </li>
            );
          })}
        </ol>
      </div>
      {!ready && (
        <div className="apc-body install-ui">
          <h2>Add it your way</h2>
          <InstallOptions startupId={startup.id} url={startup.website_url} placement={placement} />
          <div className="install-verification">
            <InstallCheckPanel url={startup.website_url} check={check} onCheck={onCheck} title="Added it?" />
          </div>
          <p className="apc-watch"><Loader2 aria-hidden="true" />No need to check, really. We notice the bar by ourselves the first time someone opens your site.</p>
          <details className="apc-help">
            <summary>Something not working?</summary>
            <InstallHelp placement={placement} />
          </details>
        </div>
      )}
    </section>
  );
}
