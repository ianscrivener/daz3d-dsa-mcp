export function validateWorkerToken(
  providedToken: string | undefined,
  expectedToken: string | undefined,
): boolean {
  if (!expectedToken) {
    return true;
  }

  return Boolean(providedToken) && providedToken === expectedToken;
}
