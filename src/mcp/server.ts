import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { AppContext } from "../appContext";
import { loadConfig } from "../config";
import { logInfo } from "../observability/logger";
import { renderCurrentSettings } from "./tools/renderCurrentSettings";

export interface RuntimeMcpServer {
  start: () => Promise<void>;
}

export function createMcpServer(context: AppContext): RuntimeMcpServer {
  const config = loadConfig();
  const server = new McpServer({
    name: "daz3d-dsa-mcp",
    version: "0.1.0",
  });

  server.tool(
    "render_current_settings",
    "Trigger a DAZ render using the currently active DAZ Studio render settings.",
    async () => {
      const result = await renderCurrentSettings(context, config);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result),
          },
        ],
      };
    },
  );

  return {
    start: async () => {
      const transport = new StdioServerTransport();
      await server.connect(transport);
      logInfo("MCP stdio server initialized", {
        mcpPort: config.mcpPort,
        bridgePort: config.bridgePort,
        timeoutMs: config.mcpRequestTimeoutMs,
      });
    },
  };
}
