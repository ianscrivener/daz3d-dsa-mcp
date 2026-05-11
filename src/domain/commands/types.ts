export type BridgeCommandType =
  | "execute_script"
  | "execute_script_file"
  | "run_named_operation"
  | "query_status"
  | "cancel_request";

export interface BridgeCommand {
  requestId: string;
  type: BridgeCommandType;
  payload: Record<string, unknown>;
  createdAt: string;
  workerId?: string;
  startedAt?: string;
}
