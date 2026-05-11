export interface LogContext {
  [key: string]: unknown;
}

export function logInfo(message: string, context?: LogContext): void {
  console.error(JSON.stringify({ level: "info", message, ...context }));
}

export function logError(message: string, context?: LogContext): void {
  console.error(JSON.stringify({ level: "error", message, ...context }));
}
