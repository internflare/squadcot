import type { Decision, Milestone, Project } from "@/polymet/lib/types";

/** Live project data, hydrated from squadcot-service. */
export const projects: Project[] = [];
export const milestones: Milestone[] = [];
export const decisions: Decision[] = [];

export function syncProjectData(next: { projects?: Project[]; milestones?: Milestone[]; decisions?: Decision[] }) {
  if (next.projects) { projects.length = 0; projects.push(...next.projects); }
  if (next.milestones) { milestones.length = 0; milestones.push(...next.milestones); }
  if (next.decisions) { decisions.length = 0; decisions.push(...next.decisions); }
}

export const projectById = (id?: string) => projects.find((p) => p.id === id);
export const milestonesFor = (projectId: string) => milestones.filter((m) => m.projectId === projectId);
