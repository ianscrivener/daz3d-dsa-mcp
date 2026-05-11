import type { BridgeResult, RequestStatus } from "../../domain/results/types";

interface RequestRecord {
  requestId: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  result?: BridgeResult;
}

export class RequestStore {
  private readonly records = new Map<string, RequestRecord>();

  create(requestId: string): void {
    const now = new Date().toISOString();
    this.records.set(requestId, {
      requestId,
      status: "queued",
      createdAt: now,
      updatedAt: now,
    });
  }

  setStatus(requestId: string, status: RequestStatus): void {
    const current = this.records.get(requestId);
    const now = new Date().toISOString();

    this.records.set(requestId, {
      requestId,
      status,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
      result: current?.result,
    });
  }

  setResult(result: BridgeResult): void {
    const current = this.records.get(result.requestId);
    const now = new Date().toISOString();

    this.records.set(result.requestId, {
      requestId: result.requestId,
      status: result.status,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
      result,
    });
  }

  get(requestId: string): RequestRecord | undefined {
    return this.records.get(requestId);
  }

  async waitForTerminalStatus(
    requestId: string,
    timeoutMs: number,
  ): Promise<RequestRecord | undefined> {
    const started = Date.now();

    while (Date.now() - started < timeoutMs) {
      const record = this.records.get(requestId);
      if (!record) {
        return undefined;
      }

      if (
        record.status === "completed" ||
        record.status === "failed" ||
        record.status === "cancelled" ||
        record.status === "timed_out"
      ) {
        return record;
      }

      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    return this.records.get(requestId);
  }
}
