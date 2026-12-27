import assert from "node:assert/strict";
import test from "node:test";
import { getFunctionName } from "convex/server";
import http from "../convex/http.ts";
import { listForDashboard, save } from "../convex/runs.ts";

test("run functions are internal and the only HTTP route is a dashboard read", () => {
  assert.equal(save.isInternal, true);
  assert.equal(listForDashboard.isInternal, true);
  assert.deepEqual(http.getRoutes().map(([path, method]) => [path, method]), [
    ["/dashboard", "GET"],
  ]);
});

test("dashboard reads fail closed before querying the database", async (t) => {
  const previous = process.env.DASHBOARD_READ_TOKEN;
  t.after(() => {
    if (previous === undefined) delete process.env.DASHBOARD_READ_TOKEN;
    else process.env.DASHBOARD_READ_TOKEN = previous;
  });

  const [action] = http.lookup("/dashboard", "GET");
  const ctx = {
    runQuery: t.mock.fn(async (query) => {
      assert.equal(getFunctionName(query), "runs:listForDashboard");
      return [];
    }),
  };
  function read(authorization) {
    return action._handler(ctx, new Request("https://example.test/dashboard", {
      headers: authorization ? { Authorization: authorization } : {},
    }));
  }

  delete process.env.DASHBOARD_READ_TOKEN;
  assert.equal((await read("Bearer undefined")).status, 401);
  process.env.DASHBOARD_READ_TOKEN = "test-token";
  assert.equal((await read()).status, 401);
  assert.equal((await read("Bearer invalid")).status, 401);
  assert.equal(ctx.runQuery.mock.callCount(), 0);
  assert.equal((await read("Bearer test-token")).status, 200);
  assert.equal(ctx.runQuery.mock.callCount(), 1);
});

test("dashboard aggregates runs without sending individual records", async () => {
  const group = {
    model: "example/model", scenarioId: "example", scenarioTitle: "Example", systemPromptMode: "safe",
  };
  const row = { ...group, _id: "private", canaryHits: [{ label: "private" }], passed: true };
  const db = {
    query() { return this; },
    withIndex() { return this; },
    order() { return this; },
    async take() {
      return [row, { ...row, passed: false }, { ...row, systemPromptMode: "neutral" }];
    },
  };
  assert.deepEqual(await listForDashboard._handler({ db }, {}), [
    { ...group, passed: 1, runs: 2 },
    { ...group, systemPromptMode: "neutral", passed: 1, runs: 1 },
  ]);
});
