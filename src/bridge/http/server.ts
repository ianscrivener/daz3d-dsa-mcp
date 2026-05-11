import { createServer, IncomingMessage, Server, ServerResponse } from "node:http";
import { loadConfig } from "../../config";
import { getHealthyStatus } from "../../observability/health";
import { logInfo } from "../../observability/logger";
import { writeJson, writeNotFound } from "./routes/workerRoutes";

export interface BridgeServer {
  start: () => void;
}

function routeRequest(req: IncomingMessage, res: ServerResponse): void {
  if (req.method === "GET" && req.url === "/health") {
    writeJson(res, getHealthyStatus({ service: "bridge" }));
    return;
  }

  writeNotFound(res);
}

export function createBridgeServer(): BridgeServer {
  const config = loadConfig();
  const server: Server = createServer(routeRequest);

  return {
    start: () => {
      server.listen(config.bridgePort, "127.0.0.1", () => {
        logInfo("Bridge server started", { port: config.bridgePort });
      });
    },
  };
}
