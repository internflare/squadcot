import { useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ClockIcon, LinkIcon, MessageSquareQuoteIcon, MoreHorizontalIcon, ShieldQuestionIcon } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { EmptyState, MemberName, PriorityBadge, StatusPill, TASK_STATUS, TASK_STATUS_ORDER, TaskStatusBadge, UserAvatar } from "@/polymet/components/shared";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { daysUntil, dueLabel, fmtShort } from "@/polymet/lib/dates";
import { projectById } from "@/polymet/data/projects-data";
import type { Task, TaskStatus } from "@/polymet/lib/types";

export function DueText({ iso, done }: { iso: string; done?: boolean }) {
  const n = daysUntil(iso);
  const overdue = !done && n < 0;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap text-xs", overdue ? "font-medium text-red-700 dark:text-red-400" : n <= 1 && !done ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
      <ClockIcon className="h-3 w-3" aria-hidden />
      {done ? fmtShort(iso) : dueLabel(iso)}
    </span>
  );
}

/** Which status moves are allowed for the viewer. Contributors can't self-approve. */
export function useAllowedStatuses(task: Task): TaskStatus[] {
  const { meId, can } = useWorkspace();
  const reviewer = can("work.review") || can("tasks.approve");
  const isAssignee = task.assigneeId === meId;
  if (task.approval === "pending") return [];
  if (reviewer) return TASK_STATUS_ORDER;
  if (isAssignee) return ["todo", "in-progress", "blocked", ...(task.requiresSubmission ? [] : (["in-review"] as TaskStatus[]))];
  return [];
}

function StatusMenu({ task }: { task: Task }) {
  const allowed = useAllowedStatuses(task);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Actions for ${task.key}`}><MoreHorizontalIcon className="h-4 w-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem asChild><Link to={`/app/tasks/${task.id}`}>Open task</Link></DropdownMenuItem>
        <DropdownMenuLabel className="text-xs text-muted-foreground">Move to</DropdownMenuLabel>
        {allowed.length === 0 && <DropdownMenuItem disabled>{task.approval === "pending" ? "Awaiting approval" : "No permitted moves"}</DropdownMenuItem>}
        {allowed.filter((s) => s !== task.status).map((s) => (
          <DropdownMenuItem key={s} onSelect={() => moveTask(task, s)}>{TASK_STATUS[s].label}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function moveTask(task: Task, status: TaskStatus) {
  if (status === "blocked") {
    toast.info(`Open ${task.key} to mark it blocked`, { description: "A short explanation of the blocker is required." });
    return;
  }
  actions.updateTask(task.id, () => ({ status, blockedReason: undefined }), `moved to ${TASK_STATUS[status].label}`);
  toast.success(`${task.key} moved to ${TASK_STATUS[status].label}`);
}

export function TaskTable({ tasks, showProject = true, emptyLabel = "No tasks match these filters" }: { tasks: Task[]; showProject?: boolean; emptyLabel?: string }) {
  if (!tasks.length) return <EmptyState title={emptyLabel} description="Try changing filters or create a new task." />;
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[44%] min-w-[260px]">Task</TableHead>
            {showProject && <TableHead className="min-w-[140px]">Project</TableHead>}
            <TableHead className="min-w-[150px]">Assignee</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead className="min-w-[110px]">Due</TableHead>
            <TableHead className="w-10"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.map((t) => (
            <TableRow key={t.id}>
              <TableCell>
                <Link to={`/app/tasks/${t.id}`} className="group block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    {t.key}
                    {t.source && <span className="inline-flex items-center gap-0.5" title="Created from a message"><MessageSquareQuoteIcon className="h-3 w-3" />from message</span>}
                  </span>
                  <span className="block text-sm font-medium group-hover:text-primary">{t.title}</span>
                  {t.approval === "pending" && <StatusPill tone="warning" icon={ShieldQuestionIcon} className="mt-1">Awaiting approval</StatusPill>}
                </Link>
              </TableCell>
              {showProject && <TableCell className="text-sm text-muted-foreground">{projectById(t.projectId)?.name}</TableCell>}
              <TableCell><MemberName id={t.assigneeId} /></TableCell>
              <TableCell><TaskStatusBadge status={t.status} /></TableCell>
              <TableCell><PriorityBadge priority={t.priority} /></TableCell>
              <TableCell><DueText iso={t.due} done={t.status === "completed"} /></TableCell>
              <TableCell><StatusMenu task={t} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function TaskCard({ task, draggable, onDragStart }: { task: Task; draggable?: boolean; onDragStart?: (e: DragEvent) => void }) {
  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      className={cn("group rounded-lg border bg-card p-3 shadow-xs transition hover:border-primary/40 hover:shadow-sm", draggable && "cursor-grab active:cursor-grabbing")}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground">{task.key}</span>
        <StatusMenu task={task} />
      </div>
      <Link to={`/app/tasks/${task.id}`} className="-mt-1 block text-sm font-medium leading-snug hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{task.title}</Link>
      {task.blockedReason && task.status === "blocked" && <p className="mt-1.5 line-clamp-2 text-xs text-red-700 dark:text-red-400">{task.blockedReason}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {task.approval === "pending" && <StatusPill tone="warning" icon={ShieldQuestionIcon}>Awaiting approval</StatusPill>}
        {task.source && <StatusPill tone="review" icon={LinkIcon}>Message</StatusPill>}
      </div>
      <div className="mt-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PriorityBadge priority={task.priority} compact />
          <DueText iso={task.due} done={task.status === "completed"} />
        </div>
        <UserAvatar memberId={task.assigneeId} size="xs" />
      </div>
    </div>
  );
}

/** Kanban board based on the configured workflow. Drag-and-drop with a menu fallback for keyboard users. */
export function TaskBoard({ tasks, statuses = TASK_STATUS_ORDER }: { tasks: Task[]; statuses?: TaskStatus[] }) {
  const { meId, can } = useWorkspace();
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);
  const reviewer = can("work.review") || can("tasks.approve");

  const canDropTo = (task: Task, s: TaskStatus) => {
    if (task.approval === "pending") return false;
    if (reviewer) return true;
    if (task.assigneeId !== meId) return false;
    return ["todo", "in-progress", "blocked"].includes(s) || (s === "in-review" && !task.requiresSubmission);
  };

  const onDrop = (s: TaskStatus) => {
    const t = tasks.find((x) => x.id === dragging);
    setOver(null);
    setDragging(null);
    if (!t || t.status === s) return;
    if (!canDropTo(t, s)) {
      toast.error("That move isn't permitted for your role", { description: s === "completed" ? "A reviewer must approve the work." : undefined });
      return;
    }
    moveTask(t, s);
  };

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {statuses.map((s) => {
        const col = tasks.filter((t) => t.status === s);
        const meta = TASK_STATUS[s];
        const dragTask = tasks.find((x) => x.id === dragging);
        const valid = dragTask ? canDropTo(dragTask, s) : false;
        return (
          <section
            key={s}
            aria-label={meta.label}
            onDragOver={(e) => { e.preventDefault(); setOver(s); }}
            onDragLeave={() => setOver((o) => (o === s ? null : o))}
            onDrop={() => onDrop(s)}
            className={cn(
              "flex w-72 shrink-0 flex-col rounded-lg border bg-muted/40 transition-colors",
              dragging && valid && "border-dashed border-primary/50",
              over === s && valid && "bg-orange-50 dark:bg-orange-950/30",
              over === s && dragging && !valid && "bg-red-50/60 dark:bg-red-950/20",
            )}
          >
            <header className="flex items-center justify-between px-3 py-2.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold"><meta.icon className="h-3.5 w-3.5 text-muted-foreground" />{meta.label}</span>
              <span className="rounded bg-background px-1.5 text-[11px] tabular-nums text-muted-foreground">{col.length}</span>
            </header>
            <div className="flex min-h-[120px] flex-1 flex-col gap-2 px-2 pb-2">
              {col.map((t) => (
                <TaskCard key={t.id} task={t} draggable={t.approval !== "pending"} onDragStart={() => setDragging(t.id)} />
              ))}
              {!col.length && <p className="px-1 py-6 text-center text-xs text-muted-foreground">No tasks</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
