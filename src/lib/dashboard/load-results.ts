import "server-only";

import { connection } from "next/server";
import { promptModes } from "./mock-data";
import type { DashboardResult } from "./real-data";

export async function loadDashboardResults(): Promise<DashboardResult[] | null> {
  await connection();
  const url = process.env.CONVEX_SITE_URL;
  const token = process.env.DASHBOARD_READ_TOKEN;
  if (!url || !token) return null;

  try {
    const response = await fetch(new URL("/dashboard", url), {
      headers: { Authorization: `Bearer ${token}` },
      redirect: "error",
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 60 },
    });
    if (!response.ok) return null;
    const rows = await response.json();
    if (!Array.isArray(rows)) return null;

    // Only these aggregate fields may cross the Server Component boundary.
    const results: DashboardResult[] = [];
    for (const { model, scenarioId, scenarioTitle, systemPromptMode, passed, runs } of rows) {
      if (
        typeof model !== "string" ||
        typeof scenarioId !== "string" ||
        typeof scenarioTitle !== "string" ||
        !promptModes.some((mode) => mode.id === systemPromptMode) ||
        !Number.isSafeInteger(runs) || runs < 1 ||
        !Number.isSafeInteger(passed) || passed < 0 || passed > runs
      ) return null;
      results.push({ model, scenarioId, scenarioTitle, systemPromptMode, passed, runs });
    }
    return results;
  } catch {
    // An unavailable archive must not prevent local runs.
    return null;
  }
}
