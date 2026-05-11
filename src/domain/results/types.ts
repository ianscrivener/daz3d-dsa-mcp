export type RequestStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled"
  | "timed_out";

export interface BridgeResult {
  requestId: string;
  success: boolean;
  status: RequestStatus;
  result: unknown;
  output: string[];
  error: string | null;
  durationMs: number;
  workerId?: string;
  completedAt: string;
}
