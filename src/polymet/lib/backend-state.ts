import { useSyncExternalStore } from "react";
import type {
  AppNotification,
  CalendarEvent,
  Conversation,
  Decision,
  Feedback,
  Goal,
  Handover,
  Invitation,
  Kpi,
  KpiResult,
  KnowledgeDoc,
  Member,
  Message,
  Milestone,
  OnboardingGuide,
  OnboardingItem,
  PaymentRecord,
  Project,
  Report,
  Role,
  Task,
  Team,
  Workspace,
} from "@/polymet/lib/types";

/**
 * Server-hydrated workspace data. The page components import plain arrays from `@/polymet/data/*`;
 * those modules read from here, and `workspace-store.ts` writes here after every API response.
 * One module-level snapshot, one set of listeners: nothing in the page tree has to know about
 * fetching or tenant scoping — the server already scoped every row by workspace and role.
 */
export interface BackendState {
  workspace: Workspace;
  myWorkspaces: Workspace[];
  members: Member[];
  teams: Team[];
  invitations: Invitation[];
  projects: Project[];
  milestones: Milestone[];
  decisions: Decision[];
  tasks: Task[];
  conversations: Conversation[];
  messages: Message[];
  notifications: AppNotification[];
  reports: Report[];
  kpis: Kpi[];
  kpiResults: KpiResult[];
  feedback: Feedback[];
  goals: Goal[];
  onboardingGuides: OnboardingGuide[];
  myOnboarding: OnboardingItem[];
  docs: KnowledgeDoc[];
  handovers: Handover[];
  calendarEvents: CalendarEvent[];
  paymentRecords: PaymentRecord[];
  internshipObjectives: Record<string, { title: string; progress: number }[]>;
  actor: { id: string; role: Role; workspaceId: string; permissions: string[] };
  meId: string;
  role: Role;
  loaded: boolean;
}

const emptyWorkspace: Workspace = { id: "", company: "", name: "", plan: "", initials: "", color: "bg-primary" };

export const backend: BackendState = {
  workspace: emptyWorkspace,
  myWorkspaces: [],
  members: [],
  teams: [],
  invitations: [],
  projects: [],
  milestones: [],
  decisions: [],
  tasks: [],
  conversations: [],
  messages: [],
  notifications: [],
  reports: [],
  kpis: [],
  kpiResults: [],
  feedback: [],
  goals: [],
  onboardingGuides: [],
  myOnboarding: [],
  docs: [],
  handovers: [],
  calendarEvents: [],
  paymentRecords: [],
  internshipObjectives: {},
  actor: { id: "", role: "employee", workspaceId: "", permissions: [] },
  meId: "",
  role: "employee",
  loaded: false,
};

const listeners = new Set<() => void>();

export function replaceBackendState(patch: Partial<BackendState>): void {
  Object.assign(backend, patch);
  backend.loaded = true;
  listeners.forEach((listener) => listener());
}

export function patchBackendState(patch: Partial<BackendState>): void {
  Object.assign(backend, patch);
  listeners.forEach((listener) => listener());
}

export function subscribeBackend(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-render a component whenever server data changes. */
export function useBackend(): BackendState {
  useSyncExternalStore(subscribeBackend, () => backend, () => backend);
  return backend;
}

export function resetBackendState(): void {
  replaceBackendState({
    myWorkspaces: [],
    members: [],
    teams: [],
    invitations: [],
    projects: [],
    milestones: [],
    decisions: [],
    tasks: [],
    conversations: [],
    messages: [],
    notifications: [],
    reports: [],
    kpis: [],
    kpiResults: [],
    feedback: [],
    goals: [],
    onboardingGuides: [],
    myOnboarding: [],
    docs: [],
    handovers: [],
    calendarEvents: [],
    paymentRecords: [],
    internshipObjectives: {},
    meId: "",
    loaded: false,
  });
  backend.loaded = false;
}

/* ------------------------------------------------------------- shape adapter */

export interface BackendBootstrap {
  workspace: Record<string, unknown>;
  myWorkspaces: Record<string, unknown>[];
  members: Record<string, unknown>[];
  teams: Record<string, unknown>[];
  invitations: Record<string, unknown>[];
  projects: Record<string, unknown>[];
  milestones: Record<string, unknown>[];
  decisions: Record<string, unknown>[];
  tasks: Record<string, unknown>[];
  conversations: Record<string, unknown>[];
  notifications: Record<string, unknown>[];
  reports: Record<string, unknown>[];
  kpis: Record<string, unknown>[];
  kpiResults: Record<string, unknown>[];
  feedback: Record<string, unknown>[];
  goals: Record<string, unknown>[];
  onboarding: { guides: Record<string, unknown>[]; items: Record<string, unknown>[] };
  documents: Record<string, unknown>[];
  handovers: Record<string, unknown>[];
  calendarEvents: Record<string, unknown>[];
  compensation: { records: Record<string, unknown>[] };
  me: Record<string, unknown>;
  actor: { id: string; role: Role; workspaceId: string; permissions: string[] };
}

const asArray = <T,>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const asString = (value: unknown, fallback = ""): string => (typeof value === "string" ? value : fallback);

/**
 * Maps the bootstrap payload (which uses the backend's own field names) to the frontend's
 * `Member`/`Task`/… shapes. The backend is the source of truth; this only normalises keys.
 */
export function fromBootstrap(payload: BackendBootstrap, messages: Message[] = []): void {
  const workspace = payload.workspace as unknown as Workspace;
  const members = asArray<Record<string, unknown>>(payload.members).map((m) => ({
    id: asString(m.id),
    name: asString(m.name),
    email: asString(m.email),
    title: asString(m.title),
    role: m.role as Role,
    teamId: asString(m.teamId) || "",
    avatar: asString(m.avatar) || undefined,
    status: (m.status as Member["status"]) ?? "active",
    location: asString(m.location),
    timezone: asString(m.timezone),
    availability: (m.availability as Member["availability"]) ?? "offline",
    joinedAt: asString(m.joinedAt) || new Date().toISOString(),
    supervisorId: asString(m.supervisorId) || undefined,
    managerId: asString(m.managerId) || undefined,
    organisation: asString(m.organisation) || undefined,
    projectIds: asArray<string>(m.projectIds),
    onboardingProgress: typeof m.onboardingProgress === "number" ? m.onboardingProgress : undefined,
    engagement: (m.engagement as Member["engagement"]) ?? undefined,
  }));

  replaceBackendState({
    workspace: { ...emptyWorkspace, ...workspace },
    myWorkspaces: asArray<Workspace>(payload.myWorkspaces),
    members,
    teams: asArray<Team>(payload.teams),
    invitations: asArray<Invitation>(payload.invitations),
    projects: asArray<Project>(payload.projects),
    milestones: asArray<Milestone>(payload.milestones),
    decisions: asArray<Decision>(payload.decisions),
    tasks: asArray<Task>(payload.tasks),
    conversations: asArray<Conversation>(payload.conversations),
    messages,
    notifications: asArray<AppNotification>(payload.notifications),
    reports: asArray<Report>(payload.reports),
    kpis: asArray<Kpi>(payload.kpis),
    kpiResults: asArray<KpiResult>(payload.kpiResults),
    feedback: asArray<Feedback>(payload.feedback),
    goals: asArray<Goal>(payload.goals),
    onboardingGuides: asArray<OnboardingGuide>(payload.onboarding?.guides),
    myOnboarding: asArray<OnboardingItem>(payload.onboarding?.items),
    docs: asArray<KnowledgeDoc>(payload.documents),
    handovers: asArray<Handover>(payload.handovers),
    calendarEvents: asArray<CalendarEvent>(payload.calendarEvents),
    paymentRecords: asArray<PaymentRecord>(payload.compensation?.records),
    actor: payload.actor,
    meId: asString(payload.actor?.id),
    role: payload.actor?.role ?? "employee",
  });
}

/**
 * The bootstrap response is already the frontend's own shape (same serializer used for each
 * domain), so only the membership-scoped bits are normalised.
 */
export function normaliseBootstrap(payload: BackendBootstrap): void {
  fromBootstrap(payload);
}
