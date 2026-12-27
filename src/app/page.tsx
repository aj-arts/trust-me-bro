import { DashboardView } from "@/components/dashboard/dashboard-view";
import { loadDashboardResults } from "@/lib/dashboard/load-results";

export default async function Home() {
  const results = await loadDashboardResults();
  return <DashboardView results={results} />;
}
