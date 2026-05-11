import { loadConfig } from "../config";
import { logInfo } from "../observability/logger";

export interface McpServer {
  start: () => void;
}

export function createMcpServer(): McpServer {
  const config = loadConfig();

  return {
    start: () => {
      logInfo("MCP server placeholder initialized", { port: config.mcpPort });
    },
  };
}
