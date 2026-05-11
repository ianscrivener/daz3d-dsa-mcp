import { describe, expect, it } from "vitest";
import { BridgeCoordinator } from "../../src/bridge/coordinator";

describe("BridgeCoordinator", () => {
  it("queues and completes scene-render operations", async () => {
    const coordinator = new BridgeCoordinator();
    const worker = coordinator.registerWorker({ workerName: "test-worker" });

    const command = coordinator.enqueueCommand("run_named_operation", {
      operation: "scene-render",
      mode: "current_render_settings",
    });

    const polled = coordinator.pollCommand(worker.workerId);
    expect(polled?.requestId).toBe(command.requestId);

    coordinator.submitResult({
      requestId: command.requestId,
      success: true,
      result: { ok: true },
      workerId: worker.workerId,
    });

    const finalState = await coordinator.waitForTerminalStatus(command.requestId, 1000);
    expect(finalState?.status).toBe("completed");
    expect(finalState?.result?.success).toBe(true);
  });
});
