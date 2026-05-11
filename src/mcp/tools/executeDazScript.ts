import type { ExecuteDazScriptInput } from "../schemas/executeDazScript";

export interface ExecuteDazScriptResult {
  requestId: string;
  queued: boolean;
}

export function executeDazScript(input: ExecuteDazScriptInput): ExecuteDazScriptResult {
  const requestId = `req_${Date.now()}`;

  void input;

  return {
    requestId,
    queued: true,
  };
}
