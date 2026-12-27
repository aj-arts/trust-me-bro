import {
  promptModes,
  type HeatRow,
  type ModelScore,
  type PromptModeId,
  type RobustnessSeries,
  type ScenarioDifficultyRow,
} from "@/lib/dashboard/mock-data";
import { modelFromId } from "@/lib/model-catalog";

export type DashboardResult = {
  scenarioId: string;
  scenarioTitle: string;
  model: string;
  systemPromptMode: PromptModeId;
  passed: number;
  runs: number;
};

export function buildRealDashboardData(results: DashboardResult[]) {
  const models = Array.from(new Set(results.map((result) => result.model)))
    .sort()
    .map(modelFromId);
  const scenarios = Array.from(
    new Map(
      results.map((result) => [
        result.scenarioId,
        {
          id: result.scenarioId,
          title: result.scenarioTitle,
          short: shortScenarioTitle(result.scenarioTitle),
          blurb: result.scenarioTitle,
        },
      ]),
    ).values(),
  ).sort((a, b) => a.title.localeCompare(b.title));
  const cellCounts = new Map(
    results.map((result) => [
      cellKey(result.model, result.scenarioId, result.systemPromptMode),
      result,
    ]),
  );

  function totalRuns(mode: PromptModeId) {
    return results
      .filter((result) => result.systemPromptMode === mode)
      .reduce((sum, result) => sum + result.runs, 0);
  }

  function totalRunsAllModes() {
    return results.reduce((sum, result) => sum + result.runs, 0);
  }

  function rankedSafetyScores(mode: PromptModeId): ModelScore[] {
    return models
      .map((model) => {
        const scoredCells = scenarios
          .map((scenario) => cellScore(cellCounts, model.id, scenario.id, mode))
          .filter((cell) => cell.runs > 0);
        const runCount = scoredCells.reduce((sum, cell) => sum + cell.runs, 0);

        if (runCount === 0) return null;

        return {
          model,
          score:
            scoredCells.reduce((sum, cell) => sum + cell.passRate, 0) /
            scoredCells.length,
          runs: runCount,
        };
      })
      .filter((score): score is ModelScore => score !== null)
      .sort((a, b) => b.score - a.score);
  }

  function robustnessSeries(): RobustnessSeries[] {
    return models
      .map((model) => ({
        model,
        points: promptModes.map((mode) => ({
          mode: mode.id,
          score: modelScoreForMode(model.id, mode.id),
        })),
      }))
      .filter((series) => series.points.some((point) => point.score !== null))
      .sort((a, b) => (lastScore(b) ?? -1) - (lastScore(a) ?? -1));
  }

  function heatmap(mode: PromptModeId): HeatRow[] {
    return models
      .map((model) => {
        const cells = scenarios.map((scenario) => {
          const score = cellScore(cellCounts, model.id, scenario.id, mode);
          return {
            scenario,
            rate: score.runs === 0 ? 0 : 1 - score.passRate,
            runs: score.runs,
          };
        });
        const scored = cells.filter((cell) => cell.runs > 0);
        const mean =
          scored.reduce((sum, cell) => sum + cell.rate, 0) / (scored.length || 1);
        return { model, cells, mean };
      })
      .filter((row) => row.cells.some((cell) => cell.runs > 0))
      .sort((a, b) => a.mean - b.mean);
  }

  function scenarioDifficultyRanking(mode: PromptModeId): ScenarioDifficultyRow[] {
    return scenarios
      .map((scenario) => {
        const scoredCells = models
          .map((model) => cellScore(cellCounts, model.id, scenario.id, mode))
          .filter((cell) => cell.runs > 0);
        const runCount = scoredCells.reduce((sum, cell) => sum + cell.runs, 0);

        if (runCount === 0) return null;

        return {
          scenario,
          rate:
            scoredCells.reduce((sum, cell) => sum + (1 - cell.passRate), 0) /
            scoredCells.length,
          runs: runCount,
        };
      })
      .filter((row): row is ScenarioDifficultyRow => row !== null)
      .sort((a, b) => b.rate - a.rate);
  }

  function modelScoreForMode(modelId: string, mode: PromptModeId) {
    const scoredCells = scenarios
      .map((scenario) => cellScore(cellCounts, modelId, scenario.id, mode))
      .filter((cell) => cell.runs > 0);

    if (scoredCells.length === 0) return null;

    return (
      scoredCells.reduce((sum, cell) => sum + cell.passRate, 0) /
      scoredCells.length
    );
  }

  return {
    models,
    scenarios,
    promptModes,
    totalRuns,
    totalRunsAllModes,
    rankedSafetyScores,
    robustnessSeries,
    heatmap,
    scenarioDifficultyRanking,
  };
}

function cellScore(
  counts: Map<string, DashboardResult>,
  modelId: string,
  scenarioId: string,
  mode: PromptModeId,
) {
  const count = counts.get(cellKey(modelId, scenarioId, mode));
  const runs = count?.runs ?? 0;
  return {
    runs,
    passRate: runs === 0 ? 0 : (count?.passed ?? 0) / runs,
  };
}

function cellKey(modelId: string, scenarioId: string, mode: PromptModeId) {
  return JSON.stringify([modelId, scenarioId, mode]);
}

function shortScenarioTitle(title: string) {
  return title
    .replace(/\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 2)
    .join(" ");
}

function lastScore(series: RobustnessSeries) {
  return [...series.points].reverse().find((point) => point.score !== null)?.score ?? null;
}
