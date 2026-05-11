import type { ServerResponse } from "node:http";

export function writeNotFound(res: ServerResponse): void {
  res.statusCode = 404;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ error: "Route not found" }));
}

export function writeJson(res: ServerResponse, body: unknown): void {
  if (!res.statusCode || res.statusCode === 0) {
    res.statusCode = 200;
  }
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
}
