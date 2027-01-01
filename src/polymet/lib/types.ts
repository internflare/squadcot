export type Role =
  | "owner"
  | "manager"
  | "employee"
  | "intern"
  | "supervisor"
  | "collaborator";

export type MemberStatus = "active" | "pending" | "offboarding" | "removed";

export interface Member {
  id: string;
  name: string;
  email: string;
  title: string;
  role: Role;
  teamId: string;
  avatar?: string;
  status: MemberStatus;
  location: string;
  timezone: string;
  availability: "available" | "busy" | "away" | "offline";
  joinedAt: string;
  supervisorId?: string;
  managerId?: string;
  organisation?: string;
  projectIds: string[];
  onboardingProgress?: number;
  engagement?: "full-time" | "part-time" | "internship" | "contract" | "external";
}

export interface Team {
  id: string;
  name: string;
  leadId: string;
  description: string;
}

export interface Workspace {
  id: string;
  company: string;
  name: string;
  plan: string;
  initials: string;
  color: string;
}

export type InvitationStatus = "pending" | "accepted" | "declined" | "expired" | "revoked";

/** A pending workspace invitation addressed to the signed-in account's email. */
export interface PendingInvitation {
  id: string;
  workspaceId: string;
  workspaceName: string;
  companyName: string;
  role: Role;
  teamId: string | null;
  invitedByName: string;
  sentAt: string;
  expiresAt: string;
}

export interface Invitation {
  id: string;
  email: string;
  role: Role;
  teamId: string;
  invitedBy: string;
  sentAt: string;
  status: InvitationStatus;
  expiresAt: string;
}

export type ProjectStatus = "planning" | "active" | "on-hold" | "completed" | "archived";
export type Priority = "low" | "medium" | "high" | "urgent";

export interface Milestone {
  id: string;
  projectId: string;
  title: string;
  start: string;
  due: string;
  status: "upcoming" | "in-progress" | "completed" | "at-risk" | "overdue";
  progress: number;
  ownerId: string;
  description: string;
  deliverables: string[];
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  key: string;
  description: string;
  objectives: string[];
  ownerId: string;
  memberIds: string[];
  status: ProjectStatus;
  priority: Priority;
  start: string;
  due: string;
  progress: number;
  visibility: "workspace" | "members" | "private";
  workstreams: string[];
  blockers: string[];
  color: string;
}

export type TaskStatus =
  | "todo"
  | "in-progress"
  | "in-review"
  | "changes-requested"
  | "completed"
  | "blocked";

export type ApprovalState = "not-required" | "pending" | "approved" | "rejected" | "changes-requested";

export interface SourceMessageRef {
  messageId: string;
  conversationId: string;
  conversationName: string;
  authorId: string;
  excerpt: string;
  sentAt: string;
}

export interface Submission {
  id: string;
  taskId: string;
  version: number;
  submittedBy: string;
  submittedAt: string;
  note: string;
  links: string[];
  files: { name: string; size: string }[];
  status: "submitted" | "approved" | "changes-requested" | "rejected";
  reviewerId?: string;
  reviewedAt?: string;
  feedback?: string;
}

export interface TaskComment {
  id: string;
  authorId: string;
  body: string;
  at: string;
}

export interface TaskActivity {
  id: string;
  actorId: string;
  action: string;
  at: string;
}

export interface Task {
  id: string;
  key: string;
  projectId: string;
  milestoneId?: string;
  title: string;
  description: string;
  assigneeId: string;
  creatorId: string;
  reviewerId?: string;
  due: string;
  priority: Priority;
  status: TaskStatus;
  approval: ApprovalState;
  blockedReason?: string;
  requiresSubmission: boolean;
  instructions?: string;
  deliverables?: string[];
  attachments: { name: string; size: string }[];
  source?: SourceMessageRef;
  submissions: Submission[];
  comments: TaskComment[];
  activity: TaskActivity[];
  archived?: boolean;
  createdAt: string;
}

export type ConversationType = "direct" | "channel" | "project" | "room";

export interface Reaction {
  emoji: string;
  memberIds: string[];
}

export interface Message {
  id: string;
  conversationId: string;
  authorId: string;
  body: string;
  sentAt: string;
  /** Sender-generated idempotency key; also used as the optimistic bubble id. */
  clientId?: string;
  /** Member ids that have read this message (includes the author). */
  readBy?: string[];
  /** Client-only delivery state for optimistic bubbles. */
  status?: "sending" | "failed";
  replyToId?: string;
  threadCount?: number;
  reactions?: Reaction[];
  attachments?: { name: string; size: string }[];
  linkPreview?: { title: string; url: string; description: string };
  pinned?: boolean;
  linkedTaskId?: string;
  system?: boolean;
}

export interface MessageReaders {
  messageId: string;
  conversationId: string;
  totalMembers: number;
  readers: { memberId: string; name: string; readAt: string }[];
  pending: { memberId: string; name: string }[];
}

export interface Conversation {
  id: string;
  type: ConversationType;
  name: string;
  topic?: string;
  memberIds: string[];
  /** For rooms: the channel conversation that owns this room. */
  parentId?: string;
  projectId?: string;
  pinned?: boolean;
  unread: number;
  lastMessageAt?: string | null;
  lastMessage?: { body: string; authorId: string; sentAt: string } | null;
  private?: boolean;
  confidential?: boolean;
}

export type ReportStatus = "due" | "draft" | "submitted" | "approved" | "returned" | "overdue";

export interface Report {
  id: string;
  authorId: string;
  frequency: "daily" | "weekly";
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  due: string;
  status: ReportStatus;
  projectIds: string[];
  completed?: string;
  progress?: string;
  inProgress?: string;
  blockers?: string;
  support?: string;
  nextSteps?: string;
  taskIds?: string[];
  reviewerId?: string;
  submittedAt?: string;
  history: { at: string; actorId: string; action: string; note?: string }[];
}

export interface Kpi {
  id: string;
  name: string;
  description: string;
  source: string;
  unit: "%" | "count" | "rating";
  target: number;
  appliesTo: Role[];
}

export interface KpiResult {
  kpiId: string;
  memberId: string;
  period: string;
  value: number;
  evidence: string;
}

export interface Feedback {
  id: string;
  memberId: string;
  authorId: string;
  type: "praise" | "improvement" | "review" | "check-in" | "concern";
  body: string;
  at: string;
  private: boolean;
  period?: string;
}

export interface Goal {
  id: string;
  memberId: string;
  title: string;
  progress: number;
  due: string;
  status: "on-track" | "at-risk" | "completed" | "not-started";
}

export type DocStatus = "draft" | "published" | "archived";

export interface KnowledgeDoc {
  id: string;
  title: string;
  collection: string;
  type: "policy" | "guide" | "project-doc" | "training" | "video" | "link" | "file";
  status: DocStatus;
  ownerId: string;
  updatedAt: string;
  access: "workspace" | "team" | "role" | "project" | "restricted";
  accessLabel: string;
  summary: string;
  projectId?: string;
  required?: boolean;
  readTime?: string;
}

export interface Decision {
  id: string;
  projectId: string;
  title: string;
  context: string;
  outcome: string;
  decidedBy: string;
  at: string;
  sourceConversationId?: string;
  status: "accepted" | "superseded" | "proposed";
}

export interface OnboardingItem {
  id: string;
  title: string;
  kind: "welcome" | "policy" | "resource" | "task" | "meeting" | "access";
  description: string;
  done: boolean;
  required: boolean;
  docId?: string;
  taskId?: string;
}

export interface OnboardingGuide {
  id: string;
  title: string;
  audience: string;
  scope: "company" | "team" | "role" | "project";
  items: number;
  starterTasks: number;
  assignedTo: string[];
  ownerId: string;
  status: DocStatus;
  updatedAt: string;
}

export interface Handover {
  id: string;
  memberId: string;
  recipientId: string;
  ownerId: string;
  reason: "internship-complete" | "leaving" | "role-change";
  projectIds: string[];
  deadline: string;
  status: "draft" | "in-progress" | "awaiting-acknowledgement" | "acknowledged";
  checklist: { id: string; label: string; done: boolean }[];
  summary: string;
  nextSteps: string[];
  createdAt: string;
  history: { at: string; actorId: string; action: string }[];
}

export type NotificationKind =
  | "mention"
  | "reply"
  | "assignment"
  | "deadline"
  | "submission"
  | "approval"
  | "report"
  | "membership"
  | "handover"
  | "invitation";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  at: string;
  read: boolean;
  href: string;
  actorId?: string;
  confidential?: boolean;
}

export interface PaymentRecord {
  id: string;
  type: "salary" | "stipend" | "paid-test-task" | "subscription" | "platform-fee";
  memberId?: string;
  description: string;
  amount: number;
  currency: string;
  date: string;
  status: "pending" | "paid" | "failed" | "refunded" | "disputed";
  reference: string;
  method: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time?: string;
  endTime?: string;
  allDay: boolean;
  type: "task" | "milestone" | "report" | "review" | "meeting" | "check-in";
  projectId?: string;
  memberIds: string[];
  href?: string;
}
