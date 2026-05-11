import { createAppContext } from "./appContext";
import { createBridgeServer } from "./bridge/http/server";
import { createMcpServer } from "./mcp/server";

async function main(): Promise<void> {
  const context = createAppContext();
  const bridge = createBridgeServer(context);
  const mcp = createMcpServer(context);

  bridge.start();
  await mcp.start();
}

main().catch((error) => {
  console.error("Fatal startup error", error);
  process.exit(1);
});
