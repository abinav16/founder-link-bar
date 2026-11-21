import { describe, expect, it } from "vitest";
import { MCP_CLIENT_CONFIGS } from "./mcp-client-configs";

describe("MCP editor connections", () => {
  it("connects Cursor directly to the canonical remote endpoint", () => {
    const client = MCP_CLIENT_CONFIGS.find(item => item.id === "cursor");
    expect(client).toBeDefined();
    expect(JSON.parse(client?.json ?? "{}")).toEqual({ mcpServers: { startupbar: { url: "https://startupbar.co/mcp" } } });
  });
  it("uses Windsurf's serverUrl configuration key", () => {
    const client = MCP_CLIENT_CONFIGS.find(item => item.id === "windsurf");
    expect(JSON.parse(client?.json ?? "{}")).toEqual({ mcpServers: { startupbar: { serverUrl: "https://startupbar.co/mcp" } } });
  });
  it("uses an OAuth-capable local bridge for Claude Desktop file setup", () => {
    const client = MCP_CLIENT_CONFIGS.find(item => item.id === "claude-desktop");
    expect(JSON.parse(client?.json ?? "{}")).toEqual({ mcpServers: { startupbar: { command: "npx", args: ["-y", "mcp-remote", "https://startupbar.co/mcp"] } } });
  });
});