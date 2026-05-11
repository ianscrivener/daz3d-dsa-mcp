# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project Purpose

This repository hosts a Node.js MCP server that controls Daz 3D.
The transport is HTTP long polling initiated from Daz 3D using custom `.dsa` scripts.
The MCP server and HTTP bridge are part of one integrated runtime.

See project overview in [README.md](README.md).

## Current Repository State

- TypeScript-based Node.js scaffold exists.
- Runtime structure is split between MCP/bridge source and DSA artifacts:
  - `src/mcp/` for MCP tools/handlers
  - `src/bridge/` for Daz long-polling HTTP bridge
  - `dsa/` for `.dsa` worker and operation scripts

## Architecture Expectations

- Daz 3D is the polling client, not a webhook receiver.
- Keep long-poll endpoints idempotent and safe for retries.
- Treat every inbound poll as potentially delayed, duplicated, or out-of-order.
- Separate concerns:
  - MCP protocol/tool logic must not depend on Daz-specific script parsing details.
  - Daz transport should translate wire messages into internal command/event models.

## Coding Conventions For Future Changes

- Use TypeScript for all Node.js server and bridge runtime code.
- Use Biome for lint and formatting checks.
- Use Vitest for unit and integration tests.
- Prefer small modules and explicit interfaces between MCP layer and transport layer.
- Add structured logging for poll lifecycle events:
  - connection open/close
  - poll timeout
  - command dequeue/ack
  - error + correlation id
- Never hardcode local machine paths or user-specific Daz install paths.

## Reliability And Safety Requirements

- Add timeout and retry handling on both server and Daz-script interaction boundaries.
- Define command acknowledgement semantics (at-least-once delivery assumed by default).
- Validate all payloads crossing HTTP boundary; reject malformed instructions safely.
- Avoid blocking the event loop in polling handlers.

## Agent Workflow

When modifying this project:

1. Read [README.md](README.md) first.
2. If adding implementation files, keep MCP and transport code in separate directories.
3. Document any protocol assumptions in README rather than duplicating large docs here.
4. Include a small end-to-end test path once source exists:
   - enqueue MCP instruction
   - long-poll fetch from simulated Daz client
   - ack and state transition verification
5. Maintain a very brief development log in [_docs/DEVELOPMENT_LOG.md](_docs/DEVELOPMENT_LOG.md) with timestamps in reverse chronological order (newest entry first).

## What To Avoid

- Do not redesign transport away from long polling unless explicitly requested.
- Do not tightly couple `.dsa` script text generation with MCP business logic.
- Do not introduce undocumented queue semantics.

## Gaps To Clarify With Maintainer

- Preferred runtime framework inside TypeScript: plain Node.js, Fastify, or another framework.
- Command queue backend: in-memory only or persistent store.
- Authentication model for local/remote Daz polling endpoints.
