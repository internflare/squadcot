import { useSyncExternalStore } from "react";
import { apiRequest, ApiError } from "@/lib/api-client";
import authClient from "@/lib/auth-client";
import { ROLE_LABEL, can as canRole, type Permission } from "@/polymet/lib/permissions";
import { connectRealtime, sendTyping } from "@/polymet/lib/realtime";
import type {
  AppNotification,
  Conversation,
  Handover,
  Member,
  Message,
  PendingInvitation,
  MessageReaders,
  Report,
  Role,
  Task,
  TaskStatus,
  Workspace,
} from "@/polymet/lib/types";
import { syncWorkspaceData, memberById as findMember, teamById as findTeam } from "@/polymet/data/workspace-data";
import { syncProjectData } from "@/polymet/data/projects-data";
import { syncTaskData } from "@/polymet/data/tasks-data";
import { setConversationMessages, syncMessageData } from "@/polymet/data/messages-data";
import { syncMiscData } from "@/polymet/data/misc-data";
import { syncPeopleData } from "@/polymet/data/people-data";
import { syncKnowledgeData } from "@/polymet/data/knowledge-data";

/**
 * Workspace store backed by squadcot-service.
 *
 * The store keeps loading / access / workspace-selection state and a cached snapshot of the
 * server's bootstrap payload. Pages keep calling `useWorkspace()` and `actions` exactly as before;
 * every action now persists through the API and re-reads the affected slice, and the socket
 * pushes live changes into the same snapshot.
 */
export interface StoreState {
  role: Role;
  workspaceId: string;
  access: "active" | "pending";
  loading: boolean;
  error: string | null;
  signedIn: boolean;
  /** Member id in the active workspace (the id used by assigneeId/authorId/actorId fields). */
  meId: string;
  user: { id: string; name: string; email: string } | null;
  workspace: Workspace;
  myWorkspaces: Workspace[];
  workspaces: Workspace[];
  members: Member[];
  teams: import("@/polymet/lib/types").Team[];
  invitations: import("@/polymet/lib/types").Invitation[];
  /** Invitations addressed to this account awaiting an explicit accept/decline. */
  pendingInvitations: PendingInvitation[];
  /** Members currently typing in a conversation (auto-expires). */
  typing: { conversationId: string; memberId: string }[];
  /** Conversation currently open in the inbox; used for automatic read receipts. */
  activeConversationId: string;
  projects: import("@/polymet/lib/types").Project[];
  milestones: import("@/polymet/lib/types").Milestone[];
  decisions: import("@/polymet/lib/types").Decision[];
  tasks: Task[];
  conversations: Conversation[];
  messages: Message[];
  notifications: AppNotification[];
  reports: Report[];
  kpis: import("@/polymet/lib/types").Kpi[];
  kpiResults: import("@/polymet/lib/types").KpiResult[];
  feedback: import("@/polymet/lib/types").Feedback[];
  goals: import("@/polymet/lib/types").Goal[];
  onboardingGuides: import("@/polymet/lib/types").OnboardingGuide[];
  myOnboarding: import("@/polymet/lib/types").OnboardingItem[];
  docs: import("@/polymet/lib/types").KnowledgeDoc[];
  handovers: Handover[];
  calendarEvents: import("@/polymet/lib/types").CalendarEvent[];
  paymentRecords: import("@/polymet/lib/types").PaymentRecord[];
  internshipObjectives: Record<string, { title: string; progress: number }[]>;
}

const emptyWorkspace: Workspace = { id: "", company: "", name: "", plan: "", initials: "", color: "bg-primary" };

const initialState: StoreState = {
  role: "employee",
  workspaceId: "",
  access: "active",
  loading: true,
  error: null,
  signedIn: false,
  meId: "",
  user: null,
  workspace: emptyWorkspace,
  myWorkspaces: [],
  workspaces: [],
  members: [],
  teams: [],
  invitations: [],
  pendingInvitations: [],
  typing: [],
  activeConversationId: "",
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
};

let state: StoreState = initialState;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const set = (patch: Partial<StoreState> | ((s: StoreState) => Partial<StoreState>)) => {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  emit();
};

/** Mirror the snapshot into the arrays the page components import directly. */
function projectToDataModules(s: StoreState): void {
  syncWorkspaceData({
    workspaces: s.myWorkspaces.length ? s.myWorkspaces : [s.workspace],
    teams: s.teams,
    members: s.members,
    invitations: s.invitations,
  });
  syncProjectData({ projects: s.projects, milestones: s.milestones, decisions: s.decisions });
  syncTaskData(s.tasks);
  syncMessageData({ conversations: s.conversations, messages: s.messages });
  syncMiscData({ notifications: s.notifications, calendarEvents: s.calendarEvents, paymentRecords: s.paymentRecords });
  syncPeopleData({ reports: s.reports, kpis: s.kpis, kpiResults: s.kpiResults, feedback: s.feedback, goals: s.goals });
  syncKnowledgeData({ docs: s.docs, onboardingGuides: s.onboardingGuides, myOnboarding: s.myOnboarding, handovers: s.handovers });
}

/* ------------------------------------------------------------ loading state */

let realtimeDisconnect: (() => void) | null = null;
let lastWorkspaceLoaded = "";

function stopRealtime(): void {
  realtimeDisconnect?.();
  realtimeDisconnect = null;
}

/** Insert or replace a message by server id or client id, keeping chronological order. */
function upsertMessage(list: Message[], message: Message): Message[] {
  const index = list.findIndex((m) => m.id === message.id || (message.clientId && m.clientId === message.clientId));
  const next = index === -1 ? [...list, message] : list.map((m, i) => (i === index ? message : m));
  return next.sort((a, b) => a.sentAt.localeCompare(b.sentAt) || a.id.localeCompare(b.id));
}

function startRealtime(workspaceId: string): void {
  stopRealtime();
  realtimeDisconnect = connectRealtime(workspaceId, {
    onNotification: (notification) => {
      if (state.notifications.some((n) => n.id === notification.id)) return;
      set((s) => {
        const next = [notification, ...s.notifications];
        syncMiscData({ notifications: next });
        return { notifications: next };
      });
    },
    onMessage: (message) => {
      set((s) => {
        const isOwn = message.authorId === s.meId;
        const isActive = message.conversationId === s.activeConversationId;
        const alreadyKnown = s.messages.some((m) => m.id === message.id || (message.clientId && m.clientId === message.clientId && !m.id.startsWith("pending-")));
        const conversations = s.conversations.map((c) => c.id !== message.conversationId ? c : {
          ...c,
          unread: isOwn || isActive || alreadyKnown ? c.unread : c.unread + 1,
          lastMessageAt: message.sentAt,
          lastMessage: { body: message.body.slice(0, 200), authorId: message.authorId, sentAt: message.sentAt },
        });
        const next = upsertMessage(s.messages, message);
        syncMessageData({ messages: next, conversations });
        return { messages: next, conversations };
      });
      // The open thread is being read right now: acknowledge receipts on the server.
      if (message.conversationId === state.activeConversationId && message.authorId !== state.meId && typeof document !== "undefined" && document.visibilityState === "visible") {
        void actions.markConversationRead(message.conversationId);
      }
    },
    onRead: ({ memberId, messageIds }) => {
      if (!Array.isArray(messageIds) || messageIds.length === 0) return;
      const ids = new Set(messageIds);
      set((s) => {
        const next = s.messages.map((m) => (ids.has(m.id) && !(m.readBy ?? []).includes(memberId) ? { ...m, readBy: [...(m.readBy ?? []), memberId] } : m));
        syncMessageData({ messages: next });
        return { messages: next };
      });
    },
    onConversation: (conversation) => {
      set((s) => {
        // Live channel edits replace the cached row; new conversations are prepended.
        const exists = s.conversations.some((c) => c.id === conversation.id);
        const next = exists
          ? s.conversations.map((c) => (c.id === conversation.id ? { ...c, ...conversation, unread: c.unread } : c))
          : [conversation, ...s.conversations];
        syncMessageData({ conversations: next });
        return { conversations: next };
      });
    },
    onTyping: ({ conversationId, memberId, typing }) => {
      set((s) => {
        const rest = s.typing.filter((t) => !(t.conversationId === conversationId && t.memberId === memberId));
        return { typing: typing ? [...rest, { conversationId, memberId }] : rest };
      });
      if (typing) {
        // Safety net: a dropped "stopped typing" event must not leave the indicator hanging.
        setTimeout(() => {
          set((s) => ({
            typing: s.typing.filter((t) => !(t.conversationId === conversationId && t.memberId === memberId)),
          }));
        }, 6_000);
      }
    },
    onTask: (task) => {
      set((s) => {
        if (!s.tasks.some((t) => t.id === task.id)) return {};
        const next = s.tasks.map((t) => (t.id === task.id ? { ...t, ...task } : t));
        syncTaskData(next);
        return { tasks: next };
      });
    },
  });
}

const bootstrapSeq = { current: 0 };

/** Hydrate from `/bootstrap` for the selected workspace. Returns false when access is pending. */
async function loadBootstrap(workspaceId: string): Promise<boolean> {
  const seq = ++bootstrapSeq.current;
  set({ loading: true, error: null });
  try {
    const payload = (await apiRequest("/bootstrap", { workspaceId })) as Record<string, any>;
    if (seq !== bootstrapSeq.current) return true;
    const actor = payload.actor as { id?: string; role?: Role } | undefined;
    const next: Partial<StoreState> = {
      loading: false,
      access: "active",
      signedIn: true,
      user: payload.user ?? state.user,
      workspace: payload.workspace ?? state.workspace,
      myWorkspaces: payload.myWorkspaces ?? [],
      workspaces: payload.myWorkspaces ?? [],
      members: payload.members ?? [],
      teams: payload.teams ?? [],
      invitations: payload.invitations ?? [],
      typing: [],
      projects: payload.projects ?? [],
      milestones: payload.milestones ?? [],
      decisions: payload.decisions ?? [],
      tasks: payload.tasks ?? [],
      conversations: payload.conversations ?? [],
      notifications: payload.notifications ?? [],
      reports: payload.reports ?? [],
      kpis: payload.kpis ?? [],
      kpiResults: payload.kpiResults ?? [],
      feedback: payload.feedback ?? [],
      goals: payload.goals ?? [],
      onboardingGuides: payload.onboarding?.guides ?? [],
      myOnboarding: payload.onboarding?.items ?? [],
      docs: payload.documents ?? [],
      handovers: payload.handovers ?? [],
      calendarEvents: payload.calendarEvents ?? [],
      paymentRecords: payload.compensation?.records ?? [],
      internshipObjectives: payload.internshipObjectives ?? {},
      role: (actor?.role ?? state.role) as Role,
      meId: (payload.me?.id as string | undefined) ?? (actor?.id as string | undefined) ?? state.meId,
      workspaceId,
      error: null,
    };
    state = { ...state, ...next };
    projectToDataModules(state);
    emit();
    if (lastWorkspaceLoaded !== workspaceId) {
      lastWorkspaceLoaded = workspaceId;
      startRealtime(workspaceId);
    }
    return true;
  } catch (error) {
    if (seq !== bootstrapSeq.current) return true;
    const apiError = error as ApiError;
    if (apiError.status === 401) {
      set({ loading: false, signedIn: false, error: null });
      stopRealtime();
      return false;
    }
    if (apiError.status === 403) {
      // Membership pending / removed / no role yet — show the pending-access screen, not a crash.
      set({ loading: false, access: "pending", error: apiError.message });
      stopRealtime();
      return false;
    }
    set({ loading: false, error: apiError.message });
    return false;
  }
}

/** Resolve the signed-in user's workspaces and hydrate the active one. */
export async function initialiseSession(): Promise<void> {
  initialised = true;
  set({ loading: true, error: null });
  try {
    const session = await authClient.getSession();
    if (!session?.data?.user) {
      set({ loading: false, signedIn: false, user: null, access: "active" });
      stopRealtime();
      return;
    }
    const user = { id: session.data.user.id, name: session.data.user.name, email: session.data.user.email };
    const [me, mine] = await Promise.all([
    apiRequest("/me") as Promise<Record<string, any>>,
    apiRequest<{ invitations?: PendingInvitation[] }>("/invitations/mine").catch(() => ({ invitations: [] })),
  ]);
  const pendingInvitations = Array.isArray(mine?.invitations) ? mine.invitations : [];
    const memberships = (Array.isArray(me.memberships) ? me.memberships : []) as Array<{
      workspace: Workspace;
      role: Role;
      status: string;
      member: { id: string };
    }>;
    const active = memberships.filter((entry) => entry.status !== "pending");
    const myWorkspaces = active.map((entry) => entry.workspace);
    const selected = active.find((entry) => entry.workspace.id === state.workspaceId) ?? active[0];
    if (!selected) {
      set({
        loading: false,
        signedIn: true,
        user,
        myWorkspaces,
        workspaces: myWorkspaces,
        access: "pending",
        error: memberships.length ? "Your access to this workspace is still pending approval." : null,
        workspace: emptyWorkspace,
        workspaceId: "",
        pendingInvitations,
      });
      stopRealtime();
      return;
    }
    set({ user, signedIn: true, myWorkspaces, workspaces: myWorkspaces, workspaceId: selected.workspace.id, pendingInvitations });
    await loadBootstrap(selected.workspace.id);
  } catch (error) {
    const apiError = error as ApiError;
    if (apiError.status === 401) {
      set({ loading: false, signedIn: false, error: null });
      return;
    }
    set({ loading: false, error: apiError.message || "Unable to load your workspace." });
  }
}

let initialised = false;
/** Has the session bootstrap run at least once? */
export function isInitialised(): boolean {
  return initialised;
}

export async function refreshBootstrap(): Promise<void> {
  if (state.workspaceId) await loadBootstrap(state.workspaceId);
}

export async function signOut(): Promise<void> {
  await authClient.signOut().catch(() => undefined);
  stopRealtime();
  lastWorkspaceLoaded = "";
  initialised = true;
  state = { ...initialState, loading: false, signedIn: false, meId: "" };
  projectToDataModules(state);
  emit();
}

/* ------------------------------------------------------------------ actions */

let taskRefresh: ReturnType<typeof setTimeout> | null = null;
/** Coalesce bursts of inline task edits into one refresh. */
function scheduleTaskRefresh(taskId?: string): void {
  if (taskRefresh) clearTimeout(taskRefresh);
  taskRefresh = setTimeout(() => {
    taskRefresh = null;
    void refreshTask(taskId).catch(() => undefined);
  }, 60);
}

async function refreshTask(taskId?: string): Promise<void> {
  if (!state.workspaceId) return;
  const tasks = (await apiRequest<Task[]>("/tasks", { workspaceId: state.workspaceId })) as unknown as Task[];
  set((s) => {
    const next = Array.isArray(tasks) ? tasks : s.tasks;
    syncTaskData(next);
    return { tasks: next };
  });
  void taskId;
}

async function refreshNotifications(): Promise<void> {
  if (!state.workspaceId) return;
  const payload = (await apiRequest("/notifications", { workspaceId: state.workspaceId })) as unknown as { notifications: AppNotification[] };
  set((s) => {
    const next = payload.notifications ?? s.notifications;
    syncMiscData({ notifications: next });
    return { notifications: next };
  });
}

function reportFailure(error: unknown): void {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  // Surface the server's message (permission, validation, conflict) without crashing the UI.
  set({ error: message });
  // eslint-disable-next-line no-console
  console.error("[squadcot]", error);
}

export interface ProjectPatch {
  name?: string;
  description?: string;
  objectives?: string[];
  ownerId?: string;
  memberIds?: string[];
  status?: string;
  priority?: string;
  start?: string;
  due?: string;
  visibility?: string;
  workstreams?: string[];
  blockers?: string[];
  progress?: number;
}

export const actions = {
  /* -------------------------------------------------------------- session */

  /** Re-check session + membership (used by the pending-access screen and route guard). */
  recheck: async () => {
    await initialiseSession();
  },
  signOut,
  refresh: refreshBootstrap,

  /** Legacy preview affordances: role and access now come from the server. */
  setRole: (role: Role) => {
    // No-op in production: the role is derived from membership server-side.
    set({ role });
  },
  setAccess: (access: StoreState["access"]) => {
    if (access === "pending") set({ access });
    else void initialiseSession();
  },

    setWorkspace: (workspaceId: string) => {
      if (!workspaceId || workspaceId === state.workspaceId) return;
      set({ workspaceId, loading: true });
      void loadBootstrap(workspaceId);
    },

    /** Accept or decline a workspace invitation addressed to this account. */
    respondToInvitation: async (id: string, decision: "accept" | "decline"): Promise<boolean> => {
      try {
        await apiRequest(`/invitations/${id}/${decision}`, { method: "POST", body: {} });
        if (decision === "decline") {
          set((s) => ({ pendingInvitations: s.pendingInvitations.filter((inv) => inv.id !== id) }));
          return true;
        }
        await initialiseSession();
        return true;
      } catch (error) {
        reportFailure(error);
        return false;
      }
    },

    /** Create a conversation (direct, channel or project) on the server. */
    createConversation: async (input: {
      type: "direct" | "channel" | "project" | "room";
      name?: string;
      topic?: string;
      memberIds?: string[];
      projectId?: string | null;
      parentId?: string | null;
      private?: boolean;
    }): Promise<Conversation | null> => {
      if (!state.workspaceId) return null;
      try {
        const response = await apiRequest<{ conversation: Conversation }>("/conversations", {
          method: "POST",
          workspaceId: state.workspaceId,
          body: input,
        });
        const conversation = response.conversation;
        set((s) => {
          const next = [conversation, ...s.conversations.filter((c) => c.id !== conversation.id)];
          syncMessageData({ conversations: next });
          return { conversations: next };
        });
        return conversation;
      } catch (error) {
        reportFailure(error);
        return null;
      }
    },

    /** Edit a channel's details or membership. Resolves false on failure. */
    updateConversation: async (
      id: string,
      patch: { name?: string; topic?: string; private?: boolean; memberIds?: string[]; projectId?: string | null },
    ): Promise<boolean> => {
      if (!state.workspaceId) return false;
      try {
        const response = await apiRequest<{ conversation: Conversation }>(`/conversations/${id}`, {
          method: "PATCH",
          workspaceId: state.workspaceId,
          body: patch,
        });
        set((s) => {
          const next = s.conversations.map((c) => (c.id === id ? { ...c, ...response.conversation } : c));
          syncMessageData({ conversations: next });
          return { conversations: next };
        });
        return true;
      } catch (error) {
        reportFailure(error);
        return false;
      }
    },

  /* --------------------------------------------------------------- tasks */

  addTask: (task: Omit<Task, "id" | "key">): Task => {
    const optimistic: Task = { ...(task as Task), id: `pending-${Date.now()}`, key: "…" };
    set((s) => {
      const next = [optimistic, ...s.tasks];
      syncTaskData(next);
      return { tasks: next };
    });
    void (async () => {
      try {
        if (!state.workspaceId) throw new ApiError("Choose a workspace first.", 400);
        const body: Record<string, unknown> = {
          projectId: task.projectId,
          title: task.title,
          description: task.description || undefined,
          assigneeId: task.assigneeId || undefined,
          reviewerId: task.reviewerId || null,
          milestoneId: task.milestoneId || null,
          due: task.due,
          priority: task.priority,
          requiresSubmission: task.requiresSubmission,
          instructions: task.instructions || undefined,
          deliverables: task.deliverables ?? [],
          attachments: task.attachments ?? [],
          sourceMessageId: task.source?.messageId ?? null,
        };
        const created = (await apiRequest<{ task: Task }>("/tasks", {
          method: "POST",
          workspaceId: state.workspaceId,
          body,
        })).task;
        set((s) => {
          const next = s.tasks.map((t) => (t.id === optimistic.id ? created : t));
          syncTaskData(next);
          return { tasks: next };
        });
        scheduleTaskRefresh(created.id);
      } catch (error) {
        set((s) => {
          const next = s.tasks.filter((t) => t.id !== optimistic.id);
          syncTaskData(next);
          return { tasks: next };
        });
        reportFailure(error);
      }
    })();
    return optimistic;
  },

  updateTask: (id: string, fn: (t: Task) => Partial<Task>, activity?: string) => {
    const current = state.tasks.find((t) => t.id === id);
    if (!current) return;
    const patch = fn(current);
    // Optimistic merge keeps the UI instant; the server response then replaces the row.
    set((s) => {
      const next = s.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              ...patch,
              activity: activity
                ? [...t.activity, { id: `act-${Date.now()}`, actorId: state.meId, action: activity, at: new Date().toISOString() }]
                : t.activity,
            }
          : t,
      );
      syncTaskData(next);
      return { tasks: next };
    });
    void (async () => {
      if (!state.workspaceId) return;
      try {
        await persistTaskPatch(id, current, patch);
        scheduleTaskRefresh(id);
      } catch (error) {
        reportFailure(error);
        // Revert to whatever the server actually holds.
        void refreshTask(id).catch(() => undefined);
      }
    })();
  },

  /* ----------------------------------------------------------- messages */

    addMessage: async (m: Omit<Message, "id" | "sentAt">): Promise<boolean> => {
      if (!state.workspaceId) return false;
      const clientId = m.clientId ?? (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `c-${Date.now()}-${Math.random().toString(36).slice(2)}`);
      const optimistic: Message = { ...(m as Message), id: clientId, clientId, sentAt: new Date().toISOString(), status: "sending", readBy: [] };
      set((s) => {
        const next = upsertMessage(s.messages, optimistic);
        syncMessageData({ messages: next });
        return { messages: next };
      });
      try {
        const created = (await apiRequest<{ message: Message }>(`/conversations/${m.conversationId}/messages`, {
          method: "POST",
          workspaceId: state.workspaceId,
          body: {
            body: m.body,
            clientId,
            replyToId: m.replyToId ?? null,
            attachments: m.attachments ?? [],
            linkPreview: m.linkPreview ?? null,
          },
        })).message;
        const settled: Message = { ...created, clientId: created.clientId ?? clientId, status: undefined };
        set((s) => {
          const cleaned = s.messages.filter((x) => !(x.clientId === clientId && x.id !== settled.id));
          const next = upsertMessage(cleaned, settled);
          syncMessageData({ messages: next });
          return { messages: next };
        });
        return true;
      } catch (error) {
        // Keep the bubble visible as failed so the text is never lost; the user can retry.
        set((s) => {
          const next = s.messages.map((x) => (x.clientId === clientId && x.status === "sending" ? { ...x, status: "failed" as const } : x));
          syncMessageData({ messages: next });
          return { messages: next };
        });
        reportFailure(error);
        return false;
      }
    },

    /** Re-send a failed optimistic message with the same clientId (server-side idempotent). */
    retryMessage: async (messageId: string): Promise<boolean> => {
      const failed = state.messages.find((m) => m.id === messageId && m.status === "failed");
      if (!failed || !state.workspaceId) return false;
      const clientId = failed.clientId ?? failed.id;
      set((s) => ({ messages: s.messages.map((m) => (m.id === messageId ? { ...m, status: "sending" as const } : m)) }));
      try {
        const created = (await apiRequest<{ message: Message }>(`/conversations/${failed.conversationId}/messages`, {
          method: "POST",
          workspaceId: state.workspaceId,
          body: {
            body: failed.body,
            clientId,
            replyToId: failed.replyToId ?? null,
            attachments: failed.attachments ?? [],
            linkPreview: failed.linkPreview ?? null,
          },
        })).message;
        const settled: Message = { ...created, clientId: created.clientId ?? clientId, status: undefined };
        set((s) => {
          const next = upsertMessage(s.messages.filter((m) => m.id !== messageId || m.status !== "failed"), settled);
          syncMessageData({ messages: next });
          return { messages: next };
        });
        return true;
      } catch (error) {
        set((s) => ({ messages: s.messages.map((m) => (m.id === messageId ? { ...m, status: "failed" as const } : m)) }));
        reportFailure(error);
        return false;
      }
    },

    /** Toggle between sending/ready state for retry; exposed for UI retry buttons. */
    setActiveConversation: (conversationId: string) => {
      if (state.activeConversationId === conversationId) return;
      set({ activeConversationId: conversationId });
    },

    /** Acknowledge that the signed-in member has read this conversation (server records receipts). */
    markConversationRead: async (conversationId: string): Promise<void> => {
      if (!state.workspaceId) return;
      try {
        await apiRequest(`/conversations/${conversationId}/read`, { method: "POST", workspaceId: state.workspaceId, body: {} });
        set((s) => {
          const conversations = s.conversations.map((c) => (c.id === conversationId ? { ...c, unread: 0 } : c));
          syncMessageData({ conversations });
          return { conversations };
        });
      } catch {
        // Read-state needs no user-facing error; it is retried on the next message/open.
      }
    },

    /** Who has read a specific message (admins and authors). */
    loadReaders: async (messageId: string): Promise<MessageReaders | null> => {
      if (!state.workspaceId) return null;
      try {
        const response = await apiRequest<MessageReaders>(`/messages/${messageId}/readers`, { workspaceId: state.workspaceId });
        return response;
      } catch (error) {
        reportFailure(error);
        return null;
      }
    },

  toggleReaction: (messageId: string, emoji: string) => {
    void (async () => {
      if (!state.workspaceId) return;
      try {
        const response = await apiRequest<{ message: Message }>(`/messages/${messageId}/reactions`, {
          method: "POST",
          workspaceId: state.workspaceId,
          body: { emoji },
        });
        if (response?.message) {
          set((s) => {
            const next = s.messages.map((m) => (m.id === messageId ? response.message : m));
            syncMessageData({ messages: next });
            return { messages: next };
          });
        }
      } catch (error) {
        reportFailure(error);
      }
    })();
  },

  togglePin: (messageId: string) => {
    void (async () => {
      if (!state.workspaceId) return;
      try {
        const response = await apiRequest<{ message: Message }>(`/messages/${messageId}/pin`, {
          method: "POST",
          workspaceId: state.workspaceId,
        });
        if (response?.message) {
          set((s) => {
            const next = s.messages.map((m) => (m.id === messageId ? response.message : m));
            syncMessageData({ messages: next });
            return { messages: next };
          });
        }
      } catch (error) {
        reportFailure(error);
      }
    })();
  },

  /* --------------------------------------------------- notifications */

  markAllRead: () => {
    set((s) => {
      const next = s.notifications.map((n) => ({ ...n, read: true }));
      syncMiscData({ notifications: next });
      return { notifications: next };
    });
    void (async () => {
      if (!state.workspaceId) return;
      try {
        await apiRequest("/notifications/read-all", { method: "POST", workspaceId: state.workspaceId });
      } catch (error) {
        reportFailure(error);
        void refreshNotifications();
      }
    })();
  },

  markRead: (id: string) => {
    set((s) => {
      const next = s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
      syncMiscData({ notifications: next });
      return { notifications: next };
    });
    void (async () => {
      if (!state.workspaceId) return;
      try {
        await apiRequest(`/notifications/${id}/read`, { method: "POST", workspaceId: state.workspaceId });
      } catch (error) {
        reportFailure(error);
        void refreshNotifications();
      }
    })();
  },

  pushNotification: (n: Omit<AppNotification, "id" | "at" | "read">) => {
    // Notifications are now created server-side (the API notifies the right members), so this
    // keeps a local echo for optimistic UI without inventing server records.
    set((s) => {
      const next: AppNotification = { ...n, id: `local-${Date.now()}`, at: new Date().toISOString(), read: true };
      const merged = [next, ...s.notifications];
      syncMiscData({ notifications: merged });
      return { notifications: merged };
    });
  },

  /* ------------------------------------------------------ reports / handovers */

  upsertReport: (r: Report) => {
    set((s) => {
      const next = s.reports.some((x) => x.id === r.id) ? s.reports.map((x) => (x.id === r.id ? r : x)) : [r, ...s.reports];
      syncPeopleData({ reports: next });
      return { reports: next };
    });
    void (async () => {
      if (!state.workspaceId) return;
      try {
        const exists = !r.id.startsWith("rp-") && !r.id.startsWith("pending");
        if (exists) {
          const body: Record<string, unknown> = {
            frequency: r.frequency,
            periodLabel: r.periodLabel,
            periodStart: r.periodStart,
            periodEnd: r.periodEnd,
            due: r.due,
            projectIds: r.projectIds,
            completed: r.completed,
            progress: r.progress,
            inProgress: r.inProgress,
            blockers: r.blockers,
            support: r.support,
            nextSteps: r.nextSteps,
            taskIds: r.taskIds,
          };
          const saved = (await apiRequest<{ report: Report }>(`/reports/${r.id}`, {
            method: "PATCH",
            workspaceId: state.workspaceId,
            body: { ...body, submit: r.status === "submitted" },
          })).report;
          replaceReport(saved);
        } else {
          const saved = (await apiRequest<{ report: Report }>("/reports", {
            method: "POST",
            workspaceId: state.workspaceId,
            body: {
              authorId: r.authorId,
              frequency: r.frequency,
              periodLabel: r.periodLabel,
              periodStart: r.periodStart,
              periodEnd: r.periodEnd,
              due: r.due,
              projectIds: r.projectIds,
              completed: r.completed,
              progress: r.progress,
              inProgress: r.inProgress,
              blockers: r.blockers,
              support: r.support,
              nextSteps: r.nextSteps,
              taskIds: r.taskIds,
              reviewerId: r.reviewerId ?? null,
              submit: r.status === "submitted",
            },
          })).report;
          set((s) => {
            const next = s.reports.filter((x) => x.id !== r.id).concat(saved);
            syncPeopleData({ reports: next });
            return { reports: next };
          });
        }
      } catch (error) {
        reportFailure(error);
      }
    })();
  },

  updateHandover: (id: string, fn: (h: Handover) => Partial<Handover>) => {
    const before = state.handovers.find((h) => h.id === id);
    let patch: Partial<Handover> = {};
    set((s) => {
      const next = s.handovers.map((h) => {
        if (h.id !== id) return h;
        patch = fn(h);
        return { ...h, ...patch };
      });
      syncKnowledgeData({ handovers: next });
      return { handovers: next };
    });
    void (async () => {
      if (!state.workspaceId) return;
      try {
        const body: Record<string, unknown> = {};
        if (patch.checklist && before) {
          // A checkbox toggle is sent as a checklist item id + done flag (server contract).
          const changed = patch.checklist.find((c) => {
            const previous = before.checklist.find((b) => b.id === c.id);
            return previous ? previous.done !== c.done : false;
          });
          if (changed) {
            body.checklistItemId = changed.id;
            body.done = changed.done;
          }
        }
        if (patch.summary !== undefined) body.summary = patch.summary;
        if (patch.nextSteps !== undefined) body.nextSteps = patch.nextSteps;
        if (patch.status === "awaiting-acknowledgement") body.status = patch.status;
        if (patch.status === "acknowledged") body.acknowledge = true;
        await apiRequest(`/handovers/${id}`, { method: "PATCH", workspaceId: state.workspaceId, body });
        const refreshed = (await apiRequest<{ handovers: Handover[] }>("/handovers", { workspaceId: state.workspaceId })).handovers;
        if (Array.isArray(refreshed)) {
          set(() => {
            syncKnowledgeData({ handovers: refreshed });
            return { handovers: refreshed };
          });
        }
      } catch (error) {
        reportFailure(error);
      }
    })();
  },

  /** Persist a settings change to the workspace record. */
  updateWorkspace: (patch: Partial<Pick<Workspace, "name" | "company" | "plan" | "color">>) => {
    void (async () => {
      if (!state.workspaceId) return;
      try {
        const response = await apiRequest<{ workspace: Workspace }>("/workspaces/current", {
          method: "PATCH",
          workspaceId: state.workspaceId,
          body: patch,
        });
        set((s) => ({ workspace: response.workspace, myWorkspaces: s.myWorkspaces.map((w) => (w.id === response.workspace.id ? response.workspace : w)) }));
      } catch (error) {
        reportFailure(error);
      }
    })();
  },

  /** Invite a member by email + role/team. */
  inviteMember: (input: { email: string; role: Role; teamId?: string }) => {
    void (async () => {
      if (!state.workspaceId) return;
      try {
        const response = await apiRequest<{ invitation: import("@/polymet/lib/types").Invitation }>("/invitations", {
          method: "POST",
          workspaceId: state.workspaceId,
          body: { email: input.email, role: input.role, teamId: input.teamId || null },
        });
        set((s) => {
          const next = [response.invitation, ...s.invitations];
          syncWorkspaceData({ invitations: next });
          return { invitations: next };
        });
      } catch (error) {
        reportFailure(error);
      }
    })();
  },

  revokeInvitation: (id: string) => {
    void (async () => {
      if (!state.workspaceId) return;
      try {
        await apiRequest(`/invitations/${id}`, { method: "DELETE", workspaceId: state.workspaceId });
        set((s) => {
          const next = s.invitations.map((i) => (i.id === id ? { ...i, status: "revoked" as const } : i));
          syncWorkspaceData({ invitations: next });
          return { invitations: next };
        });
      } catch (error) {
        reportFailure(error);
      }
    })();
  },

  /** Change a member's workspace role, team or title. Resolves false on failure. */
  updateMember: async (
    id: string,
    patch: Partial<Pick<Member, "role" | "status" | "title">> & { teamId?: string | null },
  ): Promise<boolean> => {
    if (!state.workspaceId) return false;
    try {
      const response = await apiRequest<{ member: Member }>(`/members/${id}`, {
        method: "PATCH",
        workspaceId: state.workspaceId,
        body: patch,
      });
      set((s) => {
        const next = s.members.map((m) => (m.id === id ? response.member : m));
        syncWorkspaceData({ members: next });
        return { members: next };
      });
      return true;
    } catch (error) {
      reportFailure(error);
      return false;
    }
  },

  /** Create a project (with optional starter milestones) and add it to the snapshot. */
  createProject: (input: {
    name: string;
    description?: string;
    objectives?: string[];
    ownerId?: string;
    memberIds?: string[];
    start: string;
    due: string;
    status?: string;
    priority?: string;
    visibility?: string;
    workstreams?: string[];
    milestones?: { title: string; due: string }[];
  }) => {
    void (async () => {
      if (!state.workspaceId) return;
      try {
        const created = (await apiRequest<{ project: import("@/polymet/lib/types").Project }>("/projects", {
          method: "POST",
          workspaceId: state.workspaceId,
          body: {
            name: input.name,
            description: input.description || undefined,
            objectives: input.objectives ?? [],
            ownerId: input.ownerId || undefined,
            memberIds: input.memberIds ?? [],
            start: input.start,
            due: input.due,
            status: input.status,
            priority: input.priority,
            visibility: input.visibility,
            workstreams: input.workstreams ?? [],
          },
        })).project;
        set((s) => {
          const nextProjects = [created, ...s.projects.filter((p) => p.id !== created.id)];
          syncProjectData({ projects: nextProjects });
          return { projects: nextProjects };
        });
        for (const milestone of input.milestones ?? []) {
          if (!milestone.title.trim() || !milestone.due) continue;
          const saved = (await apiRequest<{ milestone: import("@/polymet/lib/types").Milestone }>(`/projects/${created.id}/milestones`, {
            method: "POST",
            workspaceId: state.workspaceId,
            body: { title: milestone.title.trim(), start: input.start, due: new Date(`${milestone.due}T17:00:00`).toISOString() },
          })).milestone;
          set((s) => {
            const nextMilestones = [...s.milestones, saved];
            syncProjectData({ milestones: nextMilestones });
            return { milestones: nextMilestones };
          });
        }
      } catch (error) {
        reportFailure(error);
      }
    })();
  },

  /** Edit an existing project: details, dates, people, members and status. Resolves false on failure. */
  updateProject: async (id: string, patch: ProjectPatch): Promise<boolean> => {
    if (!state.workspaceId) return false;
    try {
      const updated = (await apiRequest<{ project: import("@/polymet/lib/types").Project }>(`/projects/${id}`, {
        method: "PATCH",
        workspaceId: state.workspaceId,
        body: patch,
      })).project;
      set((s) => {
        const nextProjects = s.projects.map((p) => (p.id === updated.id ? updated : p));
        syncProjectData({ projects: nextProjects });
        return { projects: nextProjects };
      });
      return true;
    } catch (error) {
      reportFailure(error);
      return false;
    }
  },

  addMilestone: async (projectId: string, input: { title: string; start: string; due: string; status?: string; description?: string; ownerId?: string; progress?: number }): Promise<boolean> => {
    if (!state.workspaceId) return false;
    try {
      const saved = (await apiRequest<{ milestone: import("@/polymet/lib/types").Milestone }>(`/projects/${projectId}/milestones`, {
        method: "POST",
        workspaceId: state.workspaceId,
        body: input,
      })).milestone;
      set((s) => {
        const nextMilestones = [...s.milestones.filter((m) => m.id !== saved.id), saved];
        syncProjectData({ milestones: nextMilestones });
        return { milestones: nextMilestones };
      });
      return true;
    } catch (error) {
      reportFailure(error);
      return false;
    }
  },

  updateMilestone: async (id: string, patch: { title?: string; start?: string; due?: string; status?: string; description?: string; ownerId?: string; progress?: number }): Promise<boolean> => {
    if (!state.workspaceId) return false;
    try {
      const saved = (await apiRequest<{ milestone: import("@/polymet/lib/types").Milestone }>(`/milestones/${id}`, {
        method: "PATCH",
        workspaceId: state.workspaceId,
        body: patch,
      })).milestone;
      set((s) => {
        const nextMilestones = s.milestones.map((m) => (m.id === saved.id ? saved : m));
        syncProjectData({ milestones: nextMilestones });
        return { milestones: nextMilestones };
      });
      return true;
    } catch (error) {
      reportFailure(error);
      return false;
    }
  },

  deleteMilestone: async (id: string): Promise<boolean> => {
    if (!state.workspaceId) return false;
    try {
      await apiRequest(`/milestones/${id}`, { method: "DELETE", workspaceId: state.workspaceId });
      set((s) => {
        const nextMilestones = s.milestones.filter((m) => m.id !== id);
        const nextTasks = s.tasks.map((t) => (t.milestoneId === id ? { ...t, milestoneId: undefined } : t));
        syncProjectData({ milestones: nextMilestones });
        syncTaskData(nextTasks);
        return { milestones: nextMilestones, tasks: nextTasks };
      });
      return true;
    } catch (error) {
      reportFailure(error);
      return false;
    }
  },

  typing: (conversationId: string, typing: boolean) => sendTyping(conversationId, typing),

    loadConversation: (conversationId: string) => {
      void (async () => {
        if (!state.workspaceId) return;
        const seq = (loadSeq.get(conversationId) ?? 0) + 1;
        loadSeq.set(conversationId, seq);
        try {
          const response = (await apiRequest<{ messages: Message[] }>(`/conversations/${conversationId}/messages`, {
            workspaceId: state.workspaceId,
          })) as unknown as { messages: Message[] };
          // Ignore out-of-order responses: only the latest load for a conversation may apply.
          if (loadSeq.get(conversationId) !== seq) return;
          const incoming = response.messages ?? [];
          set((s) => {
            const localPending = s.messages.filter((m) =>
              m.conversationId === conversationId &&
              (m.status === "sending" || m.status === "failed") &&
              !incoming.some((i) => i.id === m.id || (m.clientId && i.clientId === m.clientId)),
            );
            const others = s.messages.filter((m) => m.conversationId !== conversationId);
            const next = [...others, ...incoming, ...localPending].sort((a, b) => a.sentAt.localeCompare(b.sentAt) || a.id.localeCompare(b.id));
            const latest = incoming.at(-1);
            const conversations = s.conversations.map((c) => (c.id === conversationId ? {
              ...c,
              unread: 0,
              lastMessageAt: latest?.sentAt ?? c.lastMessageAt,
              lastMessage: latest ? { body: latest.body.slice(0, 200), authorId: latest.authorId, sentAt: latest.sentAt } : c.lastMessage,
            } : c));
            setConversationMessages(conversationId, incoming);
            syncMessageData({ messages: next, conversations });
            return { messages: next, conversations };
          });
        } catch (error) {
          reportFailure(error);
        }
      })();
    },
};

const loadSeq = new Map<string, number>();

/* ----------------------------------------------- per-field persistence map */

async function persistTaskPatch(id: string, current: Task, patch: Partial<Task>): Promise<void> {
  if (!state.workspaceId) return;
  // Comment appended locally → POST /tasks/:id/comments returns the whole task.
  if (patch.comments && patch.comments.length > current.comments.length) {
    const added = patch.comments[patch.comments.length - 1];
    const response = await apiRequest<{ task: Task }>(`/tasks/${id}/comments`, {
      method: "POST",
      workspaceId: state.workspaceId,
      body: { body: added.body },
    });
    replaceTask(response.task);
    return;
  }

  // Submission created locally → POST /tasks/:id/submissions.
  if (patch.submissions && patch.submissions.length > current.submissions.length) {
    const sub = patch.submissions[patch.submissions.length - 1];
    const response = await apiRequest<{ task: Task }>(`/tasks/${id}/submissions`, {
      method: "POST",
      workspaceId: state.workspaceId,
      body: { note: sub.note || undefined, links: sub.links ?? [], files: sub.files ?? [] },
    });
    replaceTask(response.task);
    return;
  }

  // A submission was reviewed locally → POST /tasks/:id/submissions/:submissionId/review.
  if (patch.submissions && patch.submissions.length === current.submissions.length) {
    const reviewed = patch.submissions.find((s, index) => {
      const before = current.submissions[index];
      return before && before.status !== s.status && (s.status === "approved" || s.status === "rejected" || s.status === "changes-requested");
    });
    if (reviewed) {
      const response = await apiRequest<{ task: Task }>(`/tasks/${id}/submissions/${reviewed.id}/review`, {
        method: "POST",
        workspaceId: state.workspaceId,
        body: { decision: reviewed.status, feedback: reviewed.feedback || undefined },
      });
      replaceTask(response.task);
      return;
    }
  }

  // Field-level PATCH. Only send what actually changed.
  const body: Record<string, unknown> = {};
  if (patch.title !== undefined) body.title = patch.title;
  if (patch.description !== undefined) body.description = patch.description;
  if (patch.assigneeId !== undefined) body.assigneeId = patch.assigneeId;
  if (patch.reviewerId !== undefined) body.reviewerId = patch.reviewerId ?? null;
  if (patch.milestoneId !== undefined) body.milestoneId = patch.milestoneId ?? null;
  if (patch.due !== undefined) body.due = patch.due;
  if (patch.priority !== undefined) body.priority = patch.priority;
  if (patch.status !== undefined) body.status = patch.status as TaskStatus;
  if (patch.blockedReason !== undefined) body.blockedReason = patch.blockedReason ?? null;
  if (patch.approval !== undefined) body.approval = patch.approval;
  if (patch.archived !== undefined) body.archived = patch.archived;
  if (patch.requiresSubmission !== undefined) body.requiresSubmission = patch.requiresSubmission;
  if (patch.instructions !== undefined) body.instructions = patch.instructions ?? null;
  if (patch.deliverables !== undefined) body.deliverables = patch.deliverables;

  if (Object.keys(body).length === 0) return;
  const response = await apiRequest<{ task: Task }>(`/tasks/${id}`, {
    method: "PATCH",
    workspaceId: state.workspaceId,
    body,
  });
  replaceTask(response.task);
}

function replaceTask(task: Task): void {
  set((s) => {
    const next = s.tasks.map((t) => (t.id === task.id ? task : t));
    syncTaskData(next);
    return { tasks: next };
  });
}

function replaceReport(report: Report): void {
  set((s) => {
    const next = s.reports.map((r) => (r.id === report.id ? report : r));
    syncPeopleData({ reports: next });
    return { reports: next };
  });
}

/* -------------------------------------------------------------------- hooks */

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useStore(): StoreState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** Primary hook — current identity, permissions and tenant-scoped data. */
export function useWorkspace() {
  const s = useStore();
  const meId = s.meId || state.user?.id || "";
  const me = findMember(meId) ?? ({ id: "", name: state.user?.name ?? "", email: state.user?.email ?? "", title: "", role: s.role, teamId: "", status: "active", location: "", timezone: "", availability: "offline", joinedAt: "", projectIds: [] } as Member);
  const workspace = s.workspace;
  const can = (p: Permission) => canRole(s.role, p);

  const myWorkspaces = s.myWorkspaces;

  const assignedInternIds = s.members.filter((m) => m.supervisorId === meId).map((m) => m.id);

  const tenantProjects = s.projects;
  const visibleProjects =
    s.role === "supervisor"
      ? []
      : can("projects.viewAll")
        ? tenantProjects
        : tenantProjects.filter((p) => p.memberIds.includes(meId) || p.visibility === "workspace");
  const projectIds = new Set(visibleProjects.map((p) => p.id));
  const tenantProjectIds = new Set(tenantProjects.map((p) => p.id));

  const visibleTasks =
    s.role === "supervisor"
      ? s.tasks.filter((t) => tenantProjectIds.has(t.projectId) && assignedInternIds.includes(t.assigneeId))
      : s.tasks.filter(
          (t) =>
            projectIds.has(t.projectId) &&
            (can("tasks.viewAll") ||
              t.assigneeId === meId ||
              t.creatorId === meId ||
              visibleProjects.find((p) => p.id === t.projectId)?.memberIds.includes(meId)),
        );

  const visibleConversations = s.conversations.filter((c) => c.memberIds.includes(meId) && (!c.projectId || tenantProjectIds.has(c.projectId) || s.role === "supervisor"));

  const visibleMembers =
    s.role === "supervisor"
      ? s.members.filter((m) => assignedInternIds.includes(m.id) || m.role === "owner" || m.role === "manager")
      : s.role === "collaborator"
        ? s.members.filter((m) => m.status !== "removed" && m.projectIds.some((p) => me.projectIds.includes(p)))
        : s.members.filter((m) => m.status !== "removed" || can("members.manage"));

  return {
    ...s,
    me,
    meId,
    workspace,
    myWorkspaces,
    can,
    assignedInternIds,
    visibleProjects,
    visibleTasks,
    visibleConversations,
    visibleMembers,
    unreadCount: s.notifications.filter((n) => !n.read).length,
    ROLE_LABEL,
  };
}

export { findTeam };
