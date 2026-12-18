import { useState } from "react";
import { Check, Copy, Mail, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { agentPrompt, developerMessage, installSnippet } from "@/lib/install-snippet";

export function CopyableCode({ code, label = "HTML" }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="install-code">
      <div className="install-code-header">
        <span className="flex items-center gap-2 text-[11px] font-medium"><span aria-hidden="true" className="font-mono">&lt;/&gt;</span>{label}</span>
        <Button
          variant="ghost" size="sm"
          type="button"
          onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
          className="install-code-copy"
        >
          {copied ? <><Check className="h-3 w-3" /> Copied!</> : <><Copy className="h-3 w-3" /> Copy code</>}
        </Button>
      </div>
      <div className="install-code-body" tabIndex={0} aria-label={`${label} code`}>
        <pre className="whitespace-pre font-mono text-xs leading-7">{code}</pre>
      </div>
    </div>
  );
}

function CopyCard({ icon, title, text, copy, label, children }: { icon: React.ReactNode; title: string; text: string; copy: string; label: string; children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="install-agent">
      <span className="install-agent-icon">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="mt-1 text-muted-foreground">{text}</p>
      </div>
      <div className="install-agent-actions">
        {children}
        <button type="button" className="install-agent-copy" onClick={() => { void navigator.clipboard.writeText(copy); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
          {copied ? <Check /> : <Copy />}{copied ? "Copied" : label}
        </button>
      </div>
    </div>
  );
}

const METHODS = [["agent", "AI builder"], ["manual", "Paste it myself"], ["developer", "Ask a developer"]] as const;

/** Three ways to get the code onto a site. Used while applying and on the dashboard. */
export function InstallOptions({ startupId, url, placement, supporter = false }: { startupId: string; url: string; placement: "top" | "bottom"; supporter?: boolean }) {
  const [method, setMethod] = useState<(typeof METHODS)[number][0]>("agent");
  const message = developerMessage({ startupId, url, placement });
  return (
    <>
      <div className="install-methods" role="group" aria-label="Installation method">
        {METHODS.filter(([key]) => !supporter || key !== "developer").map(([key, label]) => (
          <button key={key} type="button" aria-pressed={method === key} onClick={() => setMethod(key)}>{label}</button>
        ))}
      </div>
      {method === "agent" && (
        <CopyCard icon={<Sparkles className="h-4 w-4" />} title="Let your AI builder add it" text="Using Lovable, Cursor or Claude Code? Paste this prompt there, then publish your site."
          copy={agentPrompt({ startupId, placement, supporter })} label="Copy prompt" />
      )}
      {method === "manual" && (
        <>
          <p className="text-[15px] text-muted-foreground">Paste this inside your website’s <code className="font-mono text-foreground">&lt;head&gt;</code>, then publish.</p>
          <CopyableCode code={installSnippet(startupId, supporter)} />
        </>
      )}
      {method === "developer" && (
        <CopyCard icon={<Send className="h-4 w-4" />} title="Someone else looks after your site?" text="Send them this note. It has your code and everything they need. No account required." copy={message} label="Copy note">
          <a className="install-agent-mail" href={`mailto:?subject=${encodeURIComponent("Small code to add to our website")}&body=${encodeURIComponent(message)}`}><Mail />Open in email</a>
        </CopyCard>
      )}
    </>
  );
}
