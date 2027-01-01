import type { Feedback, Goal, Kpi, KpiResult, Report } from "@/polymet/lib/types";

/** Live people data, hydrated from squadcot-service. */
export const reports: Report[] = [];
export const kpis: Kpi[] = [];
export const kpiResults: KpiResult[] = [];
export const feedback: Feedback[] = [];
export const goals: Goal[] = [];

export function syncPeopleData(next: { reports?: Report[]; kpis?: Kpi[]; kpiResults?: KpiResult[]; feedback?: Feedback[]; goals?: Goal[] }) {
  if (next.reports) { reports.length = 0; reports.push(...next.reports); }
  if (next.kpis) { kpis.length = 0; kpis.push(...next.kpis); }
  if (next.kpiResults) { kpiResults.length = 0; kpiResults.push(...next.kpiResults); }
  if (next.feedback) { feedback.length = 0; feedback.push(...next.feedback); }
  if (next.goals) { goals.length = 0; goals.push(...next.goals); }
}

/** Internship objectives are owned by the supervisor review model; empty until configured. */
export const internshipObjectives: Record<string, { title: string; progress: number }[]> = {};
