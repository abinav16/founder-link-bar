import { useState } from "react";
import { Check, Copy, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MCP_CLIENT_CONFIGS } from "@/lib/mcp-client-configs";

export function McpClientSetup() {
  const [selected, setSelected] = useState("cursor");
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState(false);
  async function copyConfig(id: string, json: string) {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(id);
      setError(false);
    } catch {
      setCopied(null);
      setError(true);
    }
  }
  return <div id="editor-setup" className="mcp-client-setup">
    <h3>Connect your editor</h3>
    <p>Choose your app for a ready-to-copy configuration. Keep any existing servers when merging the new entry.</p>
    <Tabs value={selected} onValueChange={value => { setSelected(value); setCopied(null); setError(false); }}>
      <TabsList className="mcp-client-tabs" aria-label="Choose your MCP client">
        {MCP_CLIENT_CONFIGS.map(client => <TabsTrigger key={client.id} value={client.id}>{client.name}</TabsTrigger>)}
      </TabsList>
      {MCP_CLIENT_CONFIGS.map(client => <TabsContent key={client.id} value={client.id} className="mcp-client-panel">
        <div className="mcp-config-box">
          <div className="mcp-config-toolbar"><code>{client.file}</code><Button variant="ghost" size="icon" aria-label={`Copy ${client.name} configuration`} title={`Copy ${client.name} configuration`} onClick={() => void copyConfig(client.id, client.json)}>{copied === client.id ? <Check /> : <Copy />}</Button></div>
          <pre tabIndex={0} aria-label={`${client.name} JSON configuration`}><code>{client.json}</code></pre>
        </div>
        <ol className="mcp-client-steps">{client.steps.map(step => <li key={step}>{step}</li>)}</ol>
        <p className="mcp-client-note">{client.note}</p>
        <a href={client.source} target="_blank" rel="noopener noreferrer" className="mcp-client-source">{client.name === "Claude Desktop" ? "Bridge documentation" : `${client.name} documentation`}<ArrowUpRight size={14} /></a>
      </TabsContent>)}
    </Tabs>
    <span className="sr-only" role="status">{copied ? "Configuration copied" : ""}</span>
    {error && <p role="alert">Copy isn’t available in this browser. Select the JSON above and copy it manually.</p>}
    <p className="mcp-client-test">Once connected, ask: <strong>“List my startups on StartupBar.”</strong> App availability varies by version and plan; ChatGPT uses a remote connector rather than these editor files.</p>
  </div>;
}