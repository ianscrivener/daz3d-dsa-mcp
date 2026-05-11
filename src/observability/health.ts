export interface HealthStatus {
  ok: boolean;
  timestamp: string;
  details?: Record<string, unknown>;
}

export function getHealthyStatus(details?: Record<string, unknown>): HealthStatus {
  return {
    ok: true,
    timestamp: new Date().toISOString(),
    details,
  };
}
