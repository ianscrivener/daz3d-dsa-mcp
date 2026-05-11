const bridgeBase = process.env.BRIDGE_BASE_URL || "http://127.0.0.1:8787";

async function postJson(path, body) {
  const response = await fetch(`${bridgeBase}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.json();
}

async function getJson(path) {
  const response = await fetch(`${bridgeBase}${path}`);
  return response.json();
}

function handleCommand(command) {
  if (command.type === "run_named_operation" && command.payload?.operation === "scene-render") {
    return {
      success: true,
      result: {
        operation: "scene-render",
        simulated: true,
        message: "Simulated render command executed",
      },
      output: ["Simulated render done"],
      error: null,
    };
  }

  return {
    success: false,
    result: null,
    output: [],
    error: `Unsupported command type: ${command.type}`,
  };
}

async function main() {
  const registration = await postJson("/worker/register", {
    worker_name: "sim-worker-1",
    platform: "simulated",
    capabilities: ["scene-render"],
  });

  const workerId = registration.worker_id;
  console.log(`Registered ${workerId}`);

  while (true) {
    const poll = await getJson(`/worker/poll?worker_id=${encodeURIComponent(workerId)}&timeout=25`);

    if (poll.idle) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      continue;
    }

    const startedAt = Date.now();
    const execution = handleCommand(poll);
    const durationMs = Date.now() - startedAt;

    await postJson("/worker/result", {
      request_id: poll.request_id,
      success: execution.success,
      result: execution.result,
      output: execution.output,
      error: execution.error,
      duration_ms: durationMs,
      worker_id: workerId,
    });

    console.log(`Handled ${poll.request_id}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
