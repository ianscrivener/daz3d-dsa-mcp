export interface AppConfig {
  bridgePort: number;
  mcpPort: number;
  workerSharedToken?: string;
}

export function loadConfig(): AppConfig {
  return {
    bridgePort: Number(process.env.BRIDGE_PORT ?? 8787),
    mcpPort: Number(process.env.MCP_PORT ?? 8788),
    workerSharedToken: process.env.WORKER_SHARED_TOKEN,
  };
}
