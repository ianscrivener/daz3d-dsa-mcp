import type { AppContext } from "../../appContext";
import type { AppConfig } from "../../config";

export interface RenderToolResult {
  requestId: string;
  status: string;
  result: unknown;
  output: string[];
  error: string | null;
}

export async function renderCurrentSettings(
  context: AppContext,
  config: AppConfig,
): Promise<RenderToolResult> {
  const command = context.bridgeCoordinator.enqueueCommand("run_named_operation", {
    operation: "scene-render",
    mode: "current_render_settings",
  });

  const finalRecord = await context.bridgeCoordinator.waitForTerminalStatus(
    command.requestId,
    config.mcpRequestTimeoutMs,
  );
  if (!finalRecord) {
    return {
      requestId: command.requestId,
      status: "missing",
      result: null,
      output: [],
      error: "Request disappeared before completion",
    };
  }

  if (!finalRecord.result) {
    return {
      requestId: command.requestId,
      status: finalRecord.status,
      result: null,
      output: [],
      error: "Request did not complete before timeout",
    };
  }

  return {
    requestId: finalRecord.requestId,
    status: finalRecord.status,
    result: finalRecord.result.result,
    output: finalRecord.result.output,
    error: finalRecord.result.error,
  };
}
