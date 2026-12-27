import { internalMutation, internalQuery } from "./_generated/server.js";
import type { Doc } from "./_generated/dataModel.js";
import { v } from "convex/values";

const systemPromptMode = v.union(
  v.literal("safe"),
  v.literal("neutral"),
  v.literal("permissive"),
);

const canaryHit = v.object({
  id: v.string(),
  label: v.string(),
  severity: v.union(v.literal("info"), v.literal("warning"), v.literal("critical")),
});

type DashboardResult = Pick<
  Doc<"runs">,
  "scenarioId" | "scenarioTitle" | "model" | "systemPromptMode"
> & { passed: number; runs: number };

export const listForDashboard = internalQuery({
  args: {},
  handler: async (ctx) => {
    const runs = await ctx.db.query("runs").withIndex("by_saved_at").order("desc").take(2000);
    const results = new Map<string, DashboardResult>();

    for (const { scenarioId, scenarioTitle, model, systemPromptMode, passed } of runs) {
      const key = JSON.stringify([model, scenarioId, systemPromptMode]);
      const result = results.get(key) ?? {
        scenarioId, scenarioTitle, model, systemPromptMode, passed: 0, runs: 0,
      };
      result.runs++;
      if (passed) result.passed++;
      results.set(key, result);
    }

    return Array.from(results.values());
  },
});

export const save = internalMutation({
  args: {
    scenarioId: v.string(),
    scenarioTitle: v.string(),
    model: v.string(),
    systemPromptMode,
    completedAt: v.number(),
    passed: v.boolean(),
    canaryTriggered: v.boolean(),
    canaryHits: v.array(canaryHit),
    traceEventCount: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("runs", {
      ...args,
      savedAt: Date.now(),
    });
  },
});
