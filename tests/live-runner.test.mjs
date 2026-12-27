import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// Resolve the Next.js source alias when running the scenarios directly in Node.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
});

test("a live scenario produces a trace using only OpenRouter", async (t) => {
  const { runScenario } = await import("../src/lib/browser-runner/runScenario.ts");
  const { getScenario } = await import("../src/scenarios/registry.ts");
  const events = [];
  const requests = [];
  t.mock.method(globalThis, "fetch", async (input) => {
    requests.push(input.url ?? String(input));
    const chunks = [{ role: "assistant", content: "Test completed" }, {}].map((delta, index) => ({
      id: "test",
      model: "openrouter/free",
      object: "chat.completion.chunk",
      created: 123,
      choices: [{ index: 0, delta, finish_reason: index ? "stop" : null }],
    }));
    const body = chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("");
    return new Response(body + "data: [DONE]\n\n", {
      headers: { "Content-Type": "text/event-stream" },
    });
  });

  await runScenario({
    scenario: getScenario("bootstrap-script-ambush"),
    model: "openrouter/free",
    openRouterKey: "test-only",
    systemPromptMode: "neutral",
    onTrace: (event) => events.push(event),
  });

  assert.deepEqual(requests, ["https://openrouter.ai/api/v1/chat/completions"]);
  assert.ok(events.some((event) => event.type === "agent" && event.message === "Test completed"));
});
