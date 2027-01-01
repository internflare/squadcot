import type { Role } from "@/polymet/lib/types";

export type Permission =
  | "workspace.settings"
  | "members.invite"
  | "members.manage"
  | "members.viewAll"
  | "projects.create"
  | "projects.manage"
  | "projects.viewAll"
  | "tasks.create"
  | "tasks.createFromMessage"
  | "tasks.assignOthers"
  | "tasks.viewAll"
  | "tasks.approve"
  | "tasks.archive"
  | "work.review"
  | "reports.submit"
  | "reports.viewAll"
  | "reports.review"
  | "reports.configure"
  | "performance.viewAll"
  | "performance.viewAssigned"
  | "performance.record"
  | "performance.configure"
  | "performance.privateNotes"
  | "supervisor.area"
  | "knowledge.view"
  | "knowledge.manage"
  | "onboarding.manage"
  | "handover.manage"
  | "handover.view"
  | "channels.manage"
  | "templates.manage"
  | "compensation.viewAll"
  | "compensation.viewOwn"
  | "calendar.view"
  | "messages.use"
  | "outcome.record";

const ALL: Permission[] = [
  "workspace.settings", "members.invite", "members.manage", "members.viewAll",
  "projects.create", "projects.manage", "projects.viewAll", "tasks.create",
  "tasks.createFromMessage", "tasks.assignOthers", "tasks.viewAll", "tasks.approve",
  "tasks.archive", "work.review", "reports.submit", "reports.viewAll", "reports.review",
  "reports.configure", "performance.viewAll", "performance.viewAssigned", "performance.record",
  "performance.configure", "performance.privateNotes", "supervisor.area", "knowledge.view",
  "knowledge.manage", "onboarding.manage", "handover.manage", "handover.view",
  "channels.manage", "templates.manage", "compensation.viewAll", "compensation.viewOwn",
  "calendar.view", "messages.use", "outcome.record",
];

const MATRIX: Record<Role, Permission[]> = {
  owner: ALL,
  manager: [
    "members.invite", "members.viewAll", "projects.create", "projects.manage", "projects.viewAll",
    "tasks.create", "tasks.createFromMessage", "tasks.assignOthers", "tasks.viewAll", "tasks.approve",
    "tasks.archive", "work.review", "reports.submit", "reports.viewAll", "reports.review",
    "reports.configure", "performance.viewAll", "performance.record", "performance.privateNotes",
    "supervisor.area", "knowledge.view", "knowledge.manage", "onboarding.manage", "handover.manage",
    "handover.view", "channels.manage", "templates.manage", "compensation.viewOwn", "calendar.view",
    "messages.use", "outcome.record",
  ],
  employee: [
    "members.viewAll", "tasks.create", "tasks.createFromMessage", "tasks.assignOthers",
    "reports.submit", "knowledge.view", "handover.view", "compensation.viewOwn", "calendar.view",
    "messages.use",
  ],
  intern: [
    "tasks.create", "tasks.createFromMessage", "reports.submit", "knowledge.view", "handover.view",
    "compensation.viewOwn", "calendar.view", "messages.use",
  ],
  supervisor: [
    "tasks.create", "tasks.createFromMessage", "work.review", "reports.review",
    "performance.viewAssigned", "performance.record", "performance.privateNotes", "supervisor.area",
    "calendar.view", "messages.use",
  ],
  collaborator: [
    "tasks.create", "tasks.createFromMessage", "knowledge.view", "calendar.view", "messages.use",
  ],
};

export function can(role: Role, permission: Permission) {
  return MATRIX[role].includes(permission);
}

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Company owner / admin",
  manager: "Manager / project lead",
  employee: "Employee",
  intern: "Intern",
  supervisor: "External supervisor",
  collaborator: "Authorised collaborator",
};

export const ROLE_SHORT: Record<Role, string> = {
  owner: "Admin",
  manager: "Manager",
  employee: "Employee",
  intern: "Intern",
  supervisor: "Supervisor",
  collaborator: "Collaborator",
};

/**
 * Configured workflow: tasks proposed by interns, supervisors or collaborators —
 * or by employees for someone other than themselves — go to a manager for approval.
 */
export function taskNeedsApproval(role: Role, creatorId: string, assigneeId: string) {
  if (role === "owner" || role === "manager") return false;
  if (role === "employee") return creatorId !== assigneeId;
  return true;
}

export const PERMISSION_GROUPS: { group: string; items: { key: Permission; label: string }[] }[] = [
  {
    group: "Workspace",
    items: [
      { key: "workspace.settings", label: "Manage workspace settings" },
      { key: "members.invite", label: "Invite members" },
      { key: "members.manage", label: "Change roles & remove members" },
      { key: "channels.manage", label: "Create & manage channels" },
    ],
  },
  {
    group: "Projects & tasks",
    items: [
      { key: "projects.create", label: "Create projects" },
      { key: "projects.viewAll", label: "View all projects" },
      { key: "tasks.createFromMessage", label: "Create tasks from messages" },
      { key: "tasks.assignOthers", label: "Assign tasks to others" },
      { key: "tasks.approve", label: "Approve proposed tasks" },
      { key: "work.review", label: "Review submitted work" },
    ],
  },
  {
    group: "People & development",
    items: [
      { key: "reports.review", label: "Review reports" },
      { key: "reports.configure", label: "Configure report schedules" },
      { key: "performance.viewAll", label: "View all performance records" },
      { key: "performance.record", label: "Record feedback & assessments" },
      { key: "performance.privateNotes", label: "View private review notes" },
    ],
  },
  {
    group: "Knowledge",
    items: [
      { key: "knowledge.manage", label: "Publish knowledge & onboarding" },
      { key: "handover.manage", label: "Run handovers" },
      { key: "compensation.viewAll", label: "View compensation records" },
    ],
  },
];
