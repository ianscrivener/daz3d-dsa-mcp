import { type IncomingMessage, type Server, type ServerResponse, createServer } from "node:http";
import { URL } from "node:url";
import type { AppContext } from "../../appContext";
import { loadConfig } from "../../config";
import { getHealthyStatus } from "../../observability/health";
import { logInfo } from "../../observability/logger";
import { validateWorkerToken } from "../auth/tokenAuth";
import { readJsonBody } from "./middleware/json";
import { writeJson, writeNotFound } from "./routes/workerRoutes";

export interface BridgeServer {
  start: () => void;
}

function unauthorized(res: ServerResponse): void {
  res.statusCode = 401;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ error: "Unauthorized" }));
}

async function routeRequest(
  req: IncomingMessage,
  res: ServerResponse,
  context: AppContext,
): Promise<void> {
  const config = loadConfig();
  const parsedUrl = new URL(req.url ?? "/", "http://127.0.0.1");

  if (req.method === "GET" && req.url === "/health") {
    writeJson(
      res,
      getHealthyStatus({ service: "bridge", queueSize: context.bridgeCoordinator.queueSize() }),
    );
    return;
  }

  if (req.method === "POST" && parsedUrl.pathname === "/worker/register") {
    const body = (await readJsonBody(req)) as {
      worker_name?: string;
      daz_version?: string;
      platform?: string;
      capabilities?: string[];
      shared_token?: string;
    };

    if (!validateWorkerToken(body.shared_token, config.workerSharedToken)) {
      unauthorized(res);
      return;
    }

    const worker = context.bridgeCoordinator.registerWorker({
      workerName: body.worker_name,
      dazVersion: body.daz_version,
      platform: body.platform,
      capabilities: body.capabilities,
    });

    writeJson(res, {
      worker_id: worker.workerId,
      poll_interval_ms: 1000,
      long_poll_timeout_s: 25,
    });
    return;
  }

  if (req.method === "GET" && parsedUrl.pathname === "/worker/poll") {
    const workerId = parsedUrl.searchParams.get("worker_id");
    if (!workerId) {
      res.statusCode = 400;
      writeJson(res, { error: "Missing worker_id" });
      return;
    }

    const command = context.bridgeCoordinator.pollCommand(workerId);
    if (!command) {
      writeJson(res, { idle: true });
      return;
    }

    writeJson(res, {
      request_id: command.requestId,
      type: command.type,
      payload: command.payload,
      created_at: command.createdAt,
      started_at: command.startedAt,
    });
    return;
  }

  if (req.method === "POST" && parsedUrl.pathname === "/worker/result") {
    const body = (await readJsonBody(req)) as {
      request_id?: string;
      success?: boolean;
      result?: unknown;
      output?: string[];
      error?: string | null;
      duration_ms?: number;
      worker_id?: string;
    };

    if (!body.request_id || typeof body.success !== "boolean") {
      res.statusCode = 400;
      writeJson(res, { error: "Invalid result payload" });
      return;
    }

    const result = context.bridgeCoordinator.submitResult({
      requestId: body.request_id,
      success: body.success,
      result: body.result,
      output: body.output,
      error: body.error,
      durationMs: body.duration_ms,
      workerId: body.worker_id,
    });

    if (!result) {
      res.statusCode = 404;
      writeJson(res, { error: "Unknown request_id" });
      return;
    }

    writeJson(res, { ok: true, status: result.status });
    return;
  }

  if (req.method === "POST" && parsedUrl.pathname === "/worker/status") {
    const body = (await readJsonBody(req)) as {
      worker_id?: string;
      status?: "idle" | "busy" | "unhealthy";
      current_request_id?: string;
    };

    if (!body.worker_id || !body.status) {
      res.statusCode = 400;
      writeJson(res, { error: "Invalid status payload" });
      return;
    }

    const worker = context.bridgeCoordinator.updateWorkerStatus(
      body.worker_id,
      body.status,
      body.current_request_id,
    );
    if (!worker) {
      res.statusCode = 404;
      writeJson(res, { error: "Unknown worker_id" });
      return;
    }

    writeJson(res, { ok: true });
    return;
  }

  if (req.method === "GET" && parsedUrl.pathname.startsWith("/mcp/request/")) {
    const requestId = parsedUrl.pathname.replace("/mcp/request/", "");
    const request = context.bridgeCoordinator.getRequest(requestId);
    if (!request) {
      res.statusCode = 404;
      writeJson(res, { error: "Request not found" });
      return;
    }

    writeJson(res, request);
    return;
  }

  if (req.method === "POST" && parsedUrl.pathname === "/mcp/render-current-settings") {
    const body = (await readJsonBody(req)) as { wait_for_completion?: boolean };
    const command = context.bridgeCoordinator.enqueueCommand("run_named_operation", {
      operation: "scene-render",
      mode: "current_render_settings",
    });

    if (body.wait_for_completion === false) {
      writeJson(res, {
        request_id: command.requestId,
        status: "queued",
      });
      return;
    }

    const timeoutMs = Number(
      parsedUrl.searchParams.get("timeout_ms") ?? config.mcpRequestTimeoutMs,
    );
    const finalRecord = await context.bridgeCoordinator.waitForTerminalStatus(
      command.requestId,
      timeoutMs,
    );

    writeJson(res, {
      request_id: command.requestId,
      status: finalRecord?.status ?? "missing",
      result: finalRecord?.result ?? null,
    });
    return;
  }

  if (req.method === "GET" && parsedUrl.pathname === "/workers") {
    writeJson(res, { workers: context.bridgeCoordinator.listWorkers() });
    return;
  }

  writeNotFound(res);
}

export function createBridgeServer(context: AppContext): BridgeServer {
  const config = loadConfig();
  const server: Server = createServer((req, res) => {
    routeRequest(req, res, context).catch((error) => {
      logInfo("Bridge request failed", { error: String(error) });
      res.statusCode = 500;
      res.end(JSON.stringify({ error: "Internal bridge error" }));
    });
  });

  return {
    start: () => {
      server.listen(config.bridgePort, "127.0.0.1", () => {
        logInfo("Bridge server started", { port: config.bridgePort });
      });
    },
  };
}
