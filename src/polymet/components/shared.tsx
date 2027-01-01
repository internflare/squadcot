import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangleIcon, ArchiveIcon, BanIcon, CheckCircle2Icon, CircleDashedIcon, CircleDotIcon,
  ClockIcon, EyeIcon, LockIcon, PauseCircleIcon, RotateCcwIcon, SignalHighIcon, SignalLowIcon,
  SignalMediumIcon, SirenIcon, XCircleIcon, type LucideIcon, InboxIcon, RefreshCwIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { memberById } from "@/polymet/data/workspace-data";
import { ROLE_SHORT } from "@/polymet/lib/permissions";
import type { Priority, ProjectStatus, Role, TaskStatus } from "@/polymet/lib/types";

/* ---------- People ---------- */

const initials = (name: string) => name.replace("Dr. ", "").split(" ").map((p) => p[0]).slice(0, 2).join("");
const AVATAR_TINTS = ["bg-orange-100 text-orange-900", "bg-violet-100 text-violet-900", "bg-amber-100 text-amber-900", "bg-emerald-100 text-emerald-900", "bg-sky-100 text-sky-900", "bg-rose-100 text-rose-900"];

export function UserAvatar({ memberId, size = "md", showStatus = false, className }: { memberId?: string; size?: "xs" | "sm" | "md" | "lg" | "xl"; showStatus?: boolean; className?: string }) {
  const m = memberById(memberId);
  const sizes = { xs: "h-5 w-5 text-[9px]", sm: "h-7 w-7 text-[11px]", md: "h-8 w-8 text-xs", lg: "h-10 w-10 text-sm", xl: "h-16 w-16 text-lg" };
  const tint = AVATAR_TINTS[(m?.name.length ?? 0) % AVATAR_TINTS.length];
  const dot = { available: "bg-emerald-500", busy: "bg-amber-500", away: "bg-stone-400", offline: "bg-stone-300" };
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <Avatar className={cn(sizes[size], "border border-background")}>
        {m?.avatar && <AvatarImage src={m.avatar} alt={m.name} />}
        <AvatarFallback className={cn("font-semibold", tint)}>{m ? initials(m.name) : "?"}</AvatarFallback>
      </Avatar>
      {showStatus && m && (
        <span className={cn("absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-background", dot[m.availability])} aria-label={m.availability} />
      )}
    </span>
  );
}

export function AvatarStack({ ids, max = 4, size = "sm" }: { ids: string[]; max?: number; size?: "xs" | "sm" | "md" }) {
  const shown = ids.slice(0, max);
  return (
    <div className="flex items-center -space-x-1.5">
      {shown.map((id) => (
        <Tooltip key={id}>
          <TooltipTrigger asChild>
            <span><UserAvatar memberId={id} size={size} /></span>
          </TooltipTrigger>
          <TooltipContent>{memberById(id)?.name}</TooltipContent>
        </Tooltip>
      ))}
      {ids.length > max && (
        <span className="ml-1 pl-2 text-xs font-medium text-muted-foreground">+{ids.length - max}</span>
      )}
    </div>
  );
}

export function MemberName({ id, withAvatar = true, sub }: { id?: string; withAvatar?: boolean; sub?: string }) {
  const m = memberById(id);
  if (!m) return <span className="text-muted-foreground">Unassigned</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      {withAvatar && <UserAvatar memberId={id} size="xs" />}
      <span className="min-w-0">
        <span className={cn("block truncate text-sm", m.status === "removed" && "text-muted-foreground line-through decoration-1")}>{m.name}</span>
        {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
      </span>
    </span>
  );
}

const ROLE_TONE: Record<Role, string> = {
  owner: "bg-orange-50 text-orange-900 border-orange-200 dark:bg-orange-950/40 dark:text-orange-200 dark:border-orange-900",
  manager: "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900",
  employee: "bg-stone-50 text-stone-800 border-stone-200 dark:bg-stone-900 dark:text-stone-200 dark:border-stone-700",
  intern: "bg-violet-50 text-violet-900 border-violet-200 dark:bg-violet-950/40 dark:text-violet-200 dark:border-violet-900",
  supervisor: "bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/40 dark:text-sky-200 dark:border-sky-900",
  collaborator: "bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/40 dark:text-teal-200 dark:border-teal-900",
};

export function RoleBadge({ role }: { role: Role }) {
  return <span className={cn("inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium", ROLE_TONE[role])}>{ROLE_SHORT[role]}</span>;
}

/* ---------- Status ---------- */

type Tone = "neutral" | "info" | "progress" | "review" | "warning" | "success" | "danger" | "muted";
const TONES: Record<Tone, string> = {
  neutral: "bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-700",
  info: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-900",
  progress: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-200 dark:border-orange-900",
  review: "bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/50 dark:text-violet-200 dark:border-violet-900",
  warning: "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-900",
  success: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-900",
  danger: "bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-200 dark:border-red-900",
  muted: "bg-muted text-muted-foreground border-border",
};

export function StatusPill({ tone, icon: Icon, children, className }: { tone: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-medium", TONES[tone], className)}>
      {Icon && <Icon className="h-3 w-3" aria-hidden />}
      {children}
    </span>
  );
}

export const TASK_STATUS: Record<TaskStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  todo: { label: "To do", tone: "neutral", icon: CircleDashedIcon },
  "in-progress": { label: "In progress", tone: "progress", icon: CircleDotIcon },
  "in-review": { label: "In review", tone: "review", icon: EyeIcon },
  "changes-requested": { label: "Changes requested", tone: "warning", icon: RotateCcwIcon },
  completed: { label: "Completed", tone: "success", icon: CheckCircle2Icon },
  blocked: { label: "Blocked", tone: "danger", icon: BanIcon },
};
export const TASK_STATUS_ORDER: TaskStatus[] = ["todo", "in-progress", "in-review", "changes-requested", "blocked", "completed"];

export function TaskStatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  const s = TASK_STATUS[status];
  return <StatusPill tone={s.tone} icon={s.icon} className={className}>{s.label}</StatusPill>;
}

export const PRIORITY: Record<Priority, { label: string; icon: LucideIcon; className: string }> = {
  low: { label: "Low", icon: SignalLowIcon, className: "text-stone-500" },
  medium: { label: "Medium", icon: SignalMediumIcon, className: "text-sky-600 dark:text-sky-400" },
  high: { label: "High", icon: SignalHighIcon, className: "text-orange-600 dark:text-orange-400" },
  urgent: { label: "Urgent", icon: SirenIcon, className: "text-red-600 dark:text-red-400" },
};

export function PriorityBadge({ priority, compact = false }: { priority: Priority; compact?: boolean }) {
  const p = PRIORITY[priority];
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium", p.className)}>
      <p.icon className="h-3.5 w-3.5" aria-hidden />
      <span className={cn(compact && "sr-only")}>{p.label}</span>
    </span>
  );
}

const PROJECT_STATUS: Record<ProjectStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  planning: { label: "Planning", tone: "info", icon: CircleDashedIcon },
  active: { label: "Active", tone: "progress", icon: CircleDotIcon },
  "on-hold": { label: "On hold", tone: "warning", icon: PauseCircleIcon },
  completed: { label: "Completed", tone: "success", icon: CheckCircle2Icon },
  archived: { label: "Archived", tone: "muted", icon: ArchiveIcon },
};
export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const s = PROJECT_STATUS[status];
  return <StatusPill tone={s.tone} icon={s.icon}>{s.label}</StatusPill>;
}

const GENERIC: Record<string, { label: string; tone: Tone; icon: LucideIcon }> = {
  pending: { label: "Pending", tone: "warning", icon: ClockIcon },
  approved: { label: "Approved", tone: "success", icon: CheckCircle2Icon },
  rejected: { label: "Rejected", tone: "danger", icon: XCircleIcon },
  "changes-requested": { label: "Changes requested", tone: "warning", icon: RotateCcwIcon },
  submitted: { label: "Submitted", tone: "review", icon: EyeIcon },
  due: { label: "Due", tone: "info", icon: ClockIcon },
  draft: { label: "Draft", tone: "neutral", icon: CircleDashedIcon },
  returned: { label: "Returned", tone: "warning", icon: RotateCcwIcon },
  overdue: { label: "Overdue", tone: "danger", icon: AlertTriangleIcon },
  published: { label: "Published", tone: "success", icon: CheckCircle2Icon },
  archived: { label: "Archived", tone: "muted", icon: ArchiveIcon },
  accepted: { label: "Accepted", tone: "success", icon: CheckCircle2Icon },
  expired: { label: "Expired", tone: "muted", icon: ClockIcon },
  revoked: { label: "Revoked", tone: "danger", icon: BanIcon },
  active: { label: "Active", tone: "success", icon: CheckCircle2Icon },
  offboarding: { label: "Offboarding", tone: "warning", icon: ClockIcon },
  removed: { label: "Access removed", tone: "muted", icon: LockIcon },
  paid: { label: "Paid", tone: "success", icon: CheckCircle2Icon },
  failed: { label: "Failed", tone: "danger", icon: XCircleIcon },
  refunded: { label: "Refunded", tone: "info", icon: RotateCcwIcon },
  disputed: { label: "Disputed", tone: "warning", icon: AlertTriangleIcon },
  "in-progress": { label: "In progress", tone: "progress", icon: CircleDotIcon },
  "awaiting-acknowledgement": { label: "Awaiting acknowledgement", tone: "review", icon: EyeIcon },
  acknowledged: { label: "Acknowledged", tone: "success", icon: CheckCircle2Icon },
  upcoming: { label: "Upcoming", tone: "neutral", icon: CircleDashedIcon },
  completed: { label: "Completed", tone: "success", icon: CheckCircle2Icon },
  "at-risk": { label: "At risk", tone: "warning", icon: AlertTriangleIcon },
  "on-track": { label: "On track", tone: "success", icon: CheckCircle2Icon },
  "not-started": { label: "Not started", tone: "neutral", icon: CircleDashedIcon },
  superseded: { label: "Superseded", tone: "muted", icon: ArchiveIcon },
  proposed: { label: "Proposed", tone: "info", icon: CircleDashedIcon },
  "not-required": { label: "No approval needed", tone: "muted", icon: CheckCircle2Icon },
};

export function StateBadge({ state }: { state: string }) {
  const s = GENERIC[state] ?? { label: state, tone: "neutral" as Tone, icon: CircleDashedIcon };
  return <StatusPill tone={s.tone} icon={s.icon}>{s.label}</StatusPill>;
}

/* ---------- Layout primitives ---------- */

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 pb-5 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-xs font-medium text-muted-foreground">{eyebrow}</div>}
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionCard({ title, action, children, className, contentClassName, description }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string; contentClassName?: string; description?: ReactNode }) {
  return (
    <Card className={cn("shadow-xs", className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 p-4 pb-3">
        <div className="min-w-0">
          <CardTitle className="text-sm font-semibold">{title}</CardTitle>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </CardHeader>
      <CardContent className={cn("p-4 pt-0", contentClassName)}>{children}</CardContent>
    </Card>
  );
}

export function StatCard({ label, value, hint, icon: Icon, href, tone = "default" }: { label: string; value: ReactNode; hint?: ReactNode; icon: LucideIcon; href?: string; tone?: "default" | "warning" | "danger" | "purple" }) {
  const toneCls = { default: "bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300", warning: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300", danger: "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300", purple: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300" }[tone];
  const body = (
    <Card className="h-full shadow-xs transition-colors hover:border-primary/40">
      <CardContent className="flex items-start gap-3 p-4">
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-md", toneCls)}><Icon className="h-4 w-4" /></span>
        <div className="min-w-0">
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
          <div className="text-xl font-semibold tabular-nums leading-tight">{value}</div>
          {hint && <div className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</div>}
        </div>
      </CardContent>
    </Card>
  );
  return href ? <Link to={href} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</Link> : body;
}

export function EmptyState({ icon: Icon = InboxIcon, title, description, action, className }: { icon?: LucideIcon; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center", className)}>
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground"><Icon className="h-5 w-5" /></span>
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PermissionDenied({ title = "You don't have access to this area", description = "Your role in this workspace doesn't include this permission. Ask a workspace admin if you need access." }: { title?: string; description?: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted"><LockIcon className="h-5 w-5 text-muted-foreground" /></span>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <Button asChild variant="outline" className="mt-5 bg-background"><Link to="/app">Go to home</Link></Button>
    </div>
  );
}

export function ErrorState({ onRetry, message = "We couldn't load this section." }: { onRetry?: () => void; message?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200" role="alert">
      <span className="flex items-center gap-2"><AlertTriangleIcon className="h-4 w-4" />{message}</span>
      {onRetry && <Button size="sm" variant="outline" className="bg-background" onClick={onRetry}><RefreshCwIcon className="h-3.5 w-3.5" />Retry</Button>}
    </div>
  );
}

export function ProgressBar({ value, className, tone = "primary" }: { value: number; className?: string; tone?: "primary" | "purple" | "success" | "warning" }) {
  const bar = { primary: "bg-primary", purple: "bg-brand-purple", success: "bg-emerald-500", warning: "bg-amber-500" }[tone];
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all", bar)} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

export function PendingFeature({ label = "Not yet enabled", description }: { label?: string; description: string }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-dashed bg-muted/40 p-4">
      <LockIcon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
