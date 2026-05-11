# daz3d-dsa-mcp\

### *An MCP Server for Daz3D using Daz-Script (DSA)*

Implementation direction: TypeScript for MCP server and bridge runtime code, with `.dsa` scripts isolated under `dsa/`.

## Current Vertical Slice

This repository now includes a working vertical slice for command flow:

1. MCP stdio server tool: `render_current_settings`
2. Local HTTP bridge and queue on `127.0.0.1:8787`
3. DAZ worker protocol endpoints:
	- `POST /worker/register`
	- `GET /worker/poll`
	- `POST /worker/result`
	- `POST /worker/status`
4. DAZ worker script entrypoint: `dsa/worker/worker.dsa`

The vertical slice command is represented as a bridge operation:

- `run_named_operation` with `operation: "scene-render"`

## Project Structure

- `src/` - TypeScript runtime for MCP + bridge
- `dsa/` - DAZ Script worker and operation scripts
- `contracts/` - command/result and worker API contracts
- `scripts/dev/` - local simulation utilities
- `.vscode/mcp.json` - MCP server config for local workspace

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Build:

```bash
npm run build
```

3. Run type check:

```bash
npm run check
```

## Simulated End-to-End Test

This validates queue/poll/result behavior without DAZ Studio.

1. Start the MCP + bridge process:

```bash
node dist/main.js
```

2. In another terminal, start the simulated worker:

```bash
npm run e2e:simulated-worker
```

3. Trigger render command through bridge test endpoint:

```bash
curl -s -X POST http://127.0.0.1:8787/mcp/render-current-settings
```

Expected response status is `completed` with simulated output.

## Real DAZ End-to-End Test

1. Build and start runtime:

```bash
npm run build
node dist/main.js
```

2. In DAZ Studio Script IDE, run `dsa/worker/worker.dsa`.
3. From MCP client, call tool `render_current_settings`.
4. Confirm DAZ starts render using current render settings.
5. If needed, inspect status via:

```bash
curl -s http://127.0.0.1:8787/workers
```

## MCP Client Config

Workspace MCP config is provided in `.vscode/mcp.json` and points to:

- command: `node`
- args: `dist/main.js`
- cwd: workspace root

If your MCP client uses a different schema key than `servers`, adapt the same values into that key.

## Resume Checklist (Tomorrow)

1. Start runtime:

```bash
npm run serve
```

2. Confirm bridge health:

```bash
curl -s http://127.0.0.1:8787/health
```

3. In DAZ Studio Script IDE, run `dsa/worker/worker.dsa`.
4. Verify worker registration:

```bash
curl -s http://127.0.0.1:8787/workers
```

5. Trigger render from MCP tool `render_current_settings`.

## Troubleshooting

- If `npm run start` exits immediately, ensure the project is built first (`npm run build`) or use `npm run serve`.



---
### Acknowledgments. 
 **Daz 3D**
 
 
 **Blue Moon Foundry**
 - https://github.com/bluemoonfoundry/daz-script-utils. An interesting solution for "Launching Daz3D to do a task." Though different from the goals of this project - "Control Daz3D with AI -via MCP".  

 - https://github.com/bluemoonfoundry/daz-script-server
 `daz-script-server` is an excellent concept, though it is not possible to get it working for Daz3D 2026 on Mac - as modern Macs don't support QT4.8. I look forward to when Daz Productions releases Daz3D SDK 6.x (QT6). 