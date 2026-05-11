import { randomUUID } from "node:crypto";
import type { BridgeCommand, BridgeCommandType } from "../domain/commands/types";
import type { BridgeResult, RequestStatus } from "../domain/results/types";
import { InMemoryQueue } from "./queue/inMemoryQueue";
import { RequestStore } from "./state/requestStore";

export interface WorkerRegistration {
  workerName?: string;
  dazVersion?: string;
  platform?: string;
  capabilities?: string[];
}

export interface WorkerInfo {
  workerId: string;
  workerName: string;
  status: "idle" | "busy" | "unhealthy";
  lastSeenAt: string;
  currentRequestId?: string;
  dazVersion?: string;
  platform?: string;
  capabilities?: string[];
}

export interface SubmitResultInput {
  requestId: string;
  success: boolean;
  result?: unknown;
  output?: string[];
  error?: string | null;
  durationMs?: number;
  workerId?: string;
}

export class BridgeCoordinator {
  private readonly queue = new InMemoryQueue();
  private readonly requestStore = new RequestStore();
  private readonly workers = new Map<string, WorkerInfo>();

  registerWorker(input: WorkerRegistration): WorkerInfo {
    const workerId = input.workerName || `worker-${randomUUID()}`;
    const now = new Date().toISOString();

    const worker: WorkerInfo = {
      workerId,
      workerName: input.workerName ?? workerId,
      status: "idle",
      lastSeenAt: now,
      dazVersion: input.dazVersion,
      platform: input.platform,
      capabilities: input.capabilities,
    };

    this.workers.set(workerId, worker);
    return worker;
  }

  enqueueCommand(type: BridgeCommandType, payload: Record<string, unknown>): BridgeCommand {
    const requestId = `req_${randomUUID()}`;
    const command: BridgeCommand = {
      requestId,
      type,
      payload,
      createdAt: new Date().toISOString(),
    };

    this.requestStore.create(requestId);
    this.queue.enqueue(command);
    return command;
  }

  pollCommand(workerId: string): BridgeCommand | undefined {
    const command = this.queue.dequeue();
    const worker = this.workers.get(workerId);

    if (!command) {
      if (worker) {
        worker.status = "idle";
        worker.lastSeenAt = new Date().toISOString();
        worker.currentRequestId = undefined;
      }
      return undefined;
    }

    const startedAt = new Date().toISOString();
    command.workerId = workerId;
    command.startedAt = startedAt;
    this.requestStore.setStatus(command.requestId, "running");

    if (worker) {
      worker.status = "busy";
      worker.currentRequestId = command.requestId;
      worker.lastSeenAt = startedAt;
    }

    return command;
  }

  updateWorkerStatus(
    workerId: string,
    status: "idle" | "busy" | "unhealthy",
    currentRequestId?: string,
  ): WorkerInfo | undefined {
    const worker = this.workers.get(workerId);
    if (!worker) {
      return undefined;
    }

    worker.status = status;
    worker.currentRequestId = currentRequestId;
    worker.lastSeenAt = new Date().toISOString();
    return worker;
  }

  submitResult(input: SubmitResultInput): BridgeResult | undefined {
    const current = this.requestStore.get(input.requestId);
    if (!current) {
      return undefined;
    }

    const status: RequestStatus = input.success ? "completed" : "failed";
    const result: BridgeResult = {
      requestId: input.requestId,
      success: input.success,
      status,
      result: input.result ?? null,
      output: input.output ?? [],
      error: input.error ?? null,
      durationMs: input.durationMs ?? 0,
      workerId: input.workerId,
      completedAt: new Date().toISOString(),
    };

    this.requestStore.setResult(result);

    if (input.workerId) {
      const worker = this.workers.get(input.workerId);
      if (worker) {
        worker.status = "idle";
        worker.currentRequestId = undefined;
        worker.lastSeenAt = result.completedAt;
      }
    }

    return result;
  }

  getRequest(requestId: string) {
    return this.requestStore.get(requestId);
  }

  waitForTerminalStatus(requestId: string, timeoutMs: number) {
    return this.requestStore.waitForTerminalStatus(requestId, timeoutMs);
  }

  getWorker(workerId: string): WorkerInfo | undefined {
    return this.workers.get(workerId);
  }

  listWorkers(): WorkerInfo[] {
    return Array.from(this.workers.values());
  }

  queueSize(): number {
    return this.queue.size();
  }
}
