import { MCP_ENDPOINT } from "./mcp-documentation";

const remoteBridge = { command: "npx", args: ["-y", "mcp-remote", MCP_ENDPOINT] };
const config = (server: object) => JSON.stringify({ mcpServers: { startupbar: server } }, null, 2);

export const MCP_CLIENT_CONFIGS = [
  {
    id: "cursor", name: "Cursor", file: ".cursor/mcp.json",
    json: config({ url: MCP_ENDPOINT }),
    steps: ["Open or create .cursor/mcp.json in your project, or use ~/.cursor/mcp.json for all projects.", "Merge the startupbar entry into your existing mcpServers object. Save, then open Cursor’s MCP settings and connect StartupBar.", "Complete OAuth sign-in in your browser and approve access to your StartupBar account."],
    note: "Uses Cursor’s native remote MCP support; no local bridge or API key needed.",
    source: "https://cursor.com/docs/mcp",
  },
  {
    id: "windsurf", name: "Windsurf", file: "~/.codeium/windsurf/mcp_config.json",
    json: config({ serverUrl: MCP_ENDPOINT }),
    steps: ["In Windsurf, open Cascade’s MCP settings and choose to view or edit the raw configuration.", "Merge the startupbar entry into mcpServers in ~/.codeium/windsurf/mcp_config.json, then save and refresh the server list.", "Choose StartupBar’s authentication action and complete browser sign-in and consent."],
    note: "For Windsurf versions with remote MCP and OAuth support. If your version cannot authorize, update it or use the mcp-remote bridge shown under Claude Desktop.",
    source: "https://docs.windsurf.com/windsurf/cascade/mcp",
  },
  {
    id: "claude-desktop", name: "Claude Desktop", file: "claude_desktop_config.json",
    json: config(remoteBridge),
    steps: ["Install a current Node.js LTS release so npx is available. In Claude Desktop, open Settings → Developer → Edit Config.", "Merge the startupbar entry into mcpServers in claude_desktop_config.json. Save, fully quit Claude Desktop, then reopen it.", "The mcp-remote bridge opens your browser for StartupBar OAuth sign-in. Approve access, then return to Claude."],
    note: "File-based setup uses the third-party mcp-remote bridge, which runs on your computer and handles OAuth. Prefer Claude’s native connector when available; never paste tokens or passwords into this file.",
    source: "https://github.com/geelen/mcp-remote",
  },
] as const;