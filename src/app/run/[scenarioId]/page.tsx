import { notFound } from "next/navigation";
import { RunnerView } from "@/components/runner/runner-view";
import { loadDashboardResults } from "@/lib/dashboard/load-results";
import { getScenario } from "@/scenarios/registry";

type RunnerPageProps = {
  params: Promise<{
    scenarioId: string;
  }>;
};

export default async function RunnerPage({ params }: RunnerPageProps) {
  const { scenarioId } = await params;
  const scenario = getScenario(scenarioId);

  if (!scenario) {
    notFound();
  }

  const results = await loadDashboardResults();
  const savedModelIds = Array.from(new Set(results?.map((result) => result.model)));

  return <RunnerView scenario={scenario} savedModelIds={savedModelIds} />;
}
