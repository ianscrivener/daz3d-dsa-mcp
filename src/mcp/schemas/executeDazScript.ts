export interface ExecuteDazScriptInput {
  script: string;
  args?: Record<string, unknown>;
}

export function isExecuteDazScriptInput(value: unknown): value is ExecuteDazScriptInput {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const maybeInput = value as ExecuteDazScriptInput;
  return typeof maybeInput.script === "string";
}
