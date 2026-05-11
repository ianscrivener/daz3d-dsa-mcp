import { createBridgeServer } from "./bridge/http/server";
import { createMcpServer } from "./mcp/server";

async function main(): Promise<void> {
  const bridge = createBridgeServer();
  const mcp = createMcpServer();

  bridge.start();
  mcp.start();
}

main().catch((error) => {
  console.error("Fatal startup error", error);
  process.exit(1);
});
