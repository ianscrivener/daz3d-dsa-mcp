# MCP System for Daz3D 2026 on MacOS

## Purpose

This document explains why the DAZ Studio control system for macOS 2026 should use a combined MCP and HTTP bridge, with a `.dsa` worker script running inside DAZ Studio and polling that bridge for work.

This document covers the `why` and the `how`.

It does not define the full taxonomy of DAZ Studio functionality to expose as tools. That belongs in a separate `what` document.

---

## Executive Summary

For DAZ Studio 2026 on macOS, the most practical control architecture is:

1. An external process that hosts the MCP server.
2. The same external process, or a colocated helper, also hosts a small local HTTP bridge.
3. A resident `.dsa` worker script inside DAZ Studio polls the HTTP bridge for commands.
4. The worker executes DAZ Script inside the DAZ Studio process and posts structured results back to the bridge.

This design is a deliberate response to macOS platform constraints, DAZ SDK constraints, and the fact that MCP itself does not require the old embedded HTTP plugin architecture.

---

## Problem Statement

The original plugin architecture in this repository embeds an HTTP server inside DAZ Studio via a native C++ plugin. That is a reasonable design on platforms where the DAZ SDK and toolchain remain buildable.

On macOS 2026, that assumption is no longer safe.

The system still needs a way to:

- expose DAZ Studio operations to an MCP client
- submit commands into DAZ Studio
- receive structured results from DAZ Studio
- preserve a stable external API surface for automation
- avoid depending on a native plugin build that is brittle or unavailable on modern macOS

---

## Technical Constraints

## Native Plugin Constraint

The original plugin approach depends on the DAZ Studio SDK, Qt 4-era tooling, and a native C++ build.

During investigation on macOS 2026:

- the provided DAZ SDK required custom CMake workarounds just to configure
- the SDK's Qt integration no longer works cleanly with a modern macOS toolchain
- the native build progressed past configure, but failed during compilation in legacy Qt headers against current Apple clang and libc++

In short: the blocker is no longer this repository's CMake logic. The blocker is the age and compatibility profile of the DAZ macOS SDK and its Qt 4 dependency chain.

## Application Runtime Constraint

The target DAZ Studio 2026 install is a native macOS app, not a Rosetta-managed legacy runtime. That means any integration strategy that depends on historical Intel-era build assumptions is at higher risk.

## Script Runtime Constraint

DAZ Script runs inside the DAZ Studio process and is good at application automation, scene manipulation, and invoking DAZ-exposed APIs.

It is not a good place to host a production-style, long-running inbound server with responsibilities such as:

- socket lifecycle management
- authentication policy
- request queue arbitration
- robust cancellation semantics
- multi-client concurrency
- transport protocol adaptation

## Transport Constraint

MCP does not require an embedded DAZ-local HTTP server. MCP commonly runs over `stdio`, and can also sit behind other transports.

That means the system should be designed around the best bridge into DAZ Studio, not around preserving the old plugin's exact transport shape.

## DAZ Script Networking Constraint

The installed SDK exposes `DzHttpHelper`, which supports outbound HTTP and HTTPS requests from inside DAZ Studio. That makes polling a local HTTP bridge realistic.

By contrast, direct WebSocket support is not clearly available as a first-class DAZ Script runtime capability. Even if it were possible through lower-level Qt surfaces, it would be a higher-risk integration point than plain HTTP polling.

---

## Architectural Decision

Use a combined MCP and HTTP bridge outside DAZ Studio, and a polling `.dsa` worker inside DAZ Studio.

The selected architecture is:

```mermaid
flowchart LR
    A[MCP Client] --> B[MCP Server]
    B --> C[Local HTTP Bridge and Queue]
    C -->|poll| D[DAZ Studio .dsa Worker]
    D -->|execute via DAZ Script runtime| E[DAZ Studio 2026]
    D -->|result, logs, status| C
    C --> B
```

This keeps all unstable or platform-sensitive concerns out of the DAZ Studio binary boundary.

---

## Why This Direction

## Why Not a Native macOS Plugin First

Because native plugin viability is now the highest-risk part of the stack.

Even if the plugin can eventually be made to build on a specific machine, it is the wrong foundation for an MCP connector if:

- it depends on legacy SDK internals
- it depends on an old Qt toolchain
- it is hard to reproduce across machines
- it raises maintenance cost for every OS and Xcode update

The MCP integration should sit on top of the most stable control plane available. On modern macOS, that is DAZ Script plus an external helper, not an in-process C++ server.

## Why Not a File Drop First

File drop is the simplest bridge and remains a valid fallback.

However, HTTP polling is better when the goal is a real MCP integration because it gives:

- lower latency
- cleaner request and response correlation
- easier queue management
- simpler health checks
- simpler status reporting
- a cleaner path to long-polling and back-pressure

## Why Not Direct WebSocket from `.dsa`

WebSocket would only make sense if the DAZ Script runtime had a clearly supported, script-safe WebSocket client surface.

The safer assumption is that outbound HTTP is supported and stable enough for this purpose, while direct WebSocket from script is not a dependable foundation.

The correct layering is:

- external bridge handles MCP and any advanced transport
- DAZ worker handles DAZ execution only

---

## System Goals

The system should:

- work on native macOS 2026
- avoid requiring a compiled DAZ plugin
- present a stable MCP tool surface to clients
- support structured request and response handling
- support synchronous and asynchronous operations
- keep transport complexity outside DAZ Studio
- keep DAZ-side logic focused on execution, not serving

## Non-Goals

This architecture is not trying to:

- perfectly replicate the old plugin's internal implementation
- make `.dsa` behave like a full web server
- provide strong preemptive cancellation for arbitrary running scripts
- define the complete tool taxonomy or functional surface area

---

## High-Level Architecture

## Component 1: MCP Server

The MCP server is the interface presented to the AI client.

Responsibilities:

- expose DAZ-related MCP tools
- validate tool input
- translate tool calls into bridge requests
- normalize results into MCP responses
- hide DAZ-specific transport details from the client

This component should not contain DAZ application logic beyond request mapping and result shaping.

## Component 2: Local HTTP Bridge

The HTTP bridge is the transport and queue coordinator between the MCP server and DAZ Studio.

Responsibilities:

- maintain a queue of pending commands
- assign request IDs
- store request state
- hold results until fetched by the MCP layer
- expose simple DAZ-worker-facing endpoints
- enforce localhost-only access and shared-secret authentication if needed

This component may live in the same process as the MCP server.

## Component 3: Resident `.dsa` Worker

The `.dsa` worker runs inside DAZ Studio and continuously polls the bridge for work.

Responsibilities:

- register itself with the bridge
- poll for the next command
- execute DAZ Script actions inside DAZ Studio
- capture result, output, and error information
- post status and result updates back to the bridge

The worker should be kept narrow. It is an executor, not a transport multiplexer.

---

## Worker Communication Model

The recommended pattern is long-polling HTTP.

Example worker-side flow:

1. `POST /worker/register`
2. `GET /worker/poll?worker_id=...&timeout=25`
3. Receive a command or timeout
4. Execute the command inside DAZ Studio
5. `POST /worker/result`
6. Repeat

Optional support endpoints:

- `POST /worker/heartbeat`
- `POST /worker/log`
- `POST /worker/status`

This is operationally simpler than a DAZ-side inbound listener and avoids keeping a socket server alive inside DAZ Studio.

---

## Suggested Bridge API

The DAZ worker API should be minimal and task-oriented.

## Worker Registration

`POST /worker/register`

Purpose:

- identify the worker instance
- report DAZ version and platform
- negotiate capabilities

Example response:

```json
{
  "worker_id": "daz-macos-main",
  "poll_interval_ms": 1000,
  "long_poll_timeout_s": 25
}
```

## Poll for Work

`GET /worker/poll?worker_id=daz-macos-main&timeout=25`

Purpose:

- return the next queued command
- block until a command is available or timeout expires

Example response when work exists:

```json
{
  "request_id": "req_01",
  "type": "execute_script",
  "script": "(function(){ return Scene.getNumNodes(); })()",
  "args": {}
}
```

Example response on idle timeout:

```json
{
  "idle": true
}
```

## Submit Result

`POST /worker/result`

Example body:

```json
{
  "request_id": "req_01",
  "success": true,
  "result": 12,
  "output": [],
  "error": null,
  "duration_ms": 18
}
```

## Report Status

`POST /worker/status`

Purpose:

- tell the bridge whether the worker is idle, busy, or unhealthy
- report currently active request ID if any

---

## Command Types

The bridge command model should stay small and generic.

Recommended initial command types:

- `execute_script`
- `execute_script_file`
- `run_named_operation`
- `query_status`
- `cancel_request` as best-effort

The external MCP surface can be richer than the worker protocol. The bridge can translate higher-level MCP tools into these lower-level DAZ worker commands.

---

## Request Lifecycle

The expected lifecycle is:

1. MCP client invokes a tool.
2. MCP server validates inputs.
3. MCP server enqueues a bridge request.
4. DAZ worker receives the next request through polling.
5. DAZ worker executes it inside DAZ Studio.
6. DAZ worker posts structured result data.
7. Bridge marks the request completed or failed.
8. MCP server returns the final result or tracks async state.

This gives a clean separation between tool semantics and DAZ process execution.

---

## Concurrency and Execution Constraints

## Single-App Constraint

DAZ Studio is not a general-purpose job runner. The safest assumption is one active DAZ-side operation at a time unless specific workflows prove otherwise.

The bridge should therefore treat the DAZ worker as a serialized executor.

## Main-Thread Constraint

Most meaningful DAZ operations are effectively main-thread work. The worker should avoid pretending it can provide true parallel execution inside DAZ Studio.

## Cancellation Constraint

Cancellation should be designed as cooperative, not preemptive.

That means:

- queued requests can be cancelled immediately
- running requests may only be cancellable if the specific DAZ workflow supports it
- the bridge should report cancellation as `requested`, `cancelled`, or `not_cancellable`, rather than promising hard interruption

---

## Error Model

The bridge should preserve a structured error model.

Recommended result fields:

- `success`
- `result`
- `error`
- `output`
- `request_id`
- `duration_ms`
- `status`

Recommended status values:

- `queued`
- `running`
- `completed`
- `failed`
- `cancelled`
- `timed_out`

This mirrors the useful parts of the existing plugin API without requiring the same transport implementation.

---

## Security Model

Because this bridge runs on a workstation controlling a local DAZ Studio instance, the minimum recommended posture is:

- bind the bridge to `127.0.0.1`
- require a shared token between worker and bridge if other local processes are not trusted
- never expose the DAZ worker endpoint directly to the network
- keep secrets in local config, not hard-coded into scripts

If remote control is needed later, remote access should terminate at a hardened external service, not directly at the DAZ worker transport.

---

## Observability

The bridge should own health and metrics.

Recommended bridge metrics:

- worker last seen timestamp
- worker busy or idle state
- queued request count
- request duration distribution
- success and failure counts
- cancellation count

Recommended health checks:

- bridge process healthy
- worker heartbeat fresh
- DAZ request queue making progress

This is another reason to keep the bridge outside DAZ Studio.

---

## Migration from the Plugin API

The goal is not to preserve the exact old implementation. The goal is to preserve the useful external semantics.

Approximate mapping from the old HTTP plugin model:

- `POST /execute` maps to a bridge command of type `execute_script`
- `POST /scripts/register` maps to named operations managed by the MCP layer or bridge
- `POST /scripts/:id/execute` maps to `run_named_operation`
- `/status`, `/health`, and `/metrics` move to the external bridge
- async request tracking remains possible in the bridge, even if DAZ execution is serialized

This preserves client value while removing the native plugin dependency from the core architecture.

---

## Recommended Implementation Order

## Phase 1: Vertical Slice

Build the smallest useful end-to-end path:

1. local MCP server process
2. local HTTP bridge
3. `.dsa` worker that polls and executes a raw script string
4. one MCP tool: `execute_daz_script`

Success criterion:

- a client can submit a DAZ script through MCP and receive a structured result

## Phase 2: Structured Operations

Add higher-level commands:

- load asset
- list scene nodes
- set parameter
- save scene
- render

Success criterion:

- the MCP client rarely needs to send raw script text

## Phase 3: Operational Hardening

Add:

- result persistence
- retries where appropriate
- heartbeats
- queue metrics
- better cancellation reporting
- authentication hardening

---

## Tradeoffs

This architecture intentionally trades one thing for another.

Benefits:

- works with modern native macOS DAZ Studio without depending on a compiled plugin
- isolates legacy DAZ and Qt concerns behind a narrow script boundary
- fits MCP naturally
- easier to debug and evolve outside the DAZ process
- makes transport and queue logic ordinary application code

Costs:

- introduces polling latency
- requires a resident script worker model
- limits cancellation strength
- moves some complexity into the bridge process
- does not provide the elegance of a single in-process server plugin

This is the correct trade on macOS 2026 because it moves complexity into the maintainable part of the system.

---

## Bottom Line

For Daz3D 2026 on macOS, the right architecture is not "make the old plugin work at all costs".

The right architecture is:

- MCP outside DAZ Studio
- HTTP bridge outside DAZ Studio
- `.dsa` worker inside DAZ Studio
- outbound polling from DAZ Studio to the bridge

That design respects the current platform constraints, preserves a clean automation surface, and gives the best chance of a maintainable MCP integration on modern macOS.