import { useReducer } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { CheckCircle2Icon, LinkIcon, MessageSquareQuoteIcon, PaperclipIcon, ShieldCheckIcon } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserAvatar, TASK_STATUS, PRIORITY } from "@/polymet/components/shared";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { taskNeedsApproval } from "@/polymet/lib/permissions";
import { memberById } from "@/polymet/data/workspace-data";
import { conversations } from "@/polymet/data/messages-data";
import { milestones } from "@/polymet/data/projects-data";
import { fmtDate } from "@/polymet/lib/dates";
import type { Message, Priority, Task, TaskStatus } from "@/polymet/lib/types";
import { DatePicker } from "@/polymet/components/date-picker";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided, the task is created from this message and keeps a link back to it. */
  sourceMessage?: Message;
  defaultProjectId?: string;
  onCreated?: (task: Task) => void;
}

function suggestTitle(body: string) {
  const clean = body.replace(/@[A-Z][a-z]+ [A-Z][a-z]+/g, "").replace(/\s+/g, " ").trim();
  const first = clean.split(/(?<=[.?!—])\s/)[0].replace(/[—?.!]+$/, "");
  return first.length > 80 ? `${first.slice(0, 77)}…` : first;
}

function toInputDate(offsetDays: number) {
  const x = new Date();
  x.setDate(x.getDate() + offsetDays);
  return x.toISOString().slice(0, 10);
}

interface TaskFormState {
  title: string;
  description: string;
  projectId: string;
  assigneeId: string;
  due: string;
  priority: Priority;
  status: TaskStatus;
  milestoneId: string;
  carryAttachments: boolean;
  error: string | null;
}

type TaskFormAction =
  | { type: "patch"; patch: Partial<TaskFormState> }
  | { type: "setProject"; projectId: string };

function taskFormReducer(state: TaskFormState, action: TaskFormAction): TaskFormState {
  switch (action.type) {
    case "patch":
      return { ...state, ...action.patch };
    case "setProject":
      return { ...state, projectId: action.projectId, milestoneId: "none" };
  }
}

export function TaskFormSheet({ open, onOpenChange, sourceMessage, defaultProjectId, onCreated }: Props) {
  const { role, meId, can, visibleProjects } = useWorkspace();
  const conversation = conversations.find((c) => c.id === sourceMessage?.conversationId);
  const initialProject = defaultProjectId ?? conversation?.projectId ?? visibleProjects.find((p) => p.status === "active")?.id ?? "";

  const [state, dispatch] = useReducer(taskFormReducer, undefined, () => ({
    title: sourceMessage ? suggestTitle(sourceMessage.body) : "",
    description: sourceMessage ? `Context from ${conversation?.type === "direct" ? "a direct message" : `#${conversation?.name}`}:\n“${sourceMessage.body}”` : "",
    projectId: initialProject,
    assigneeId: meId,
    due: toInputDate(3),
    priority: "medium" as Priority,
    status: "todo" as TaskStatus,
    milestoneId: "none",
    carryAttachments: true,
    error: null as string | null,
  }));
  const { title, description, projectId, assigneeId, due, priority, status, milestoneId, carryAttachments, error } = state;
  const patch = (p: Partial<TaskFormState>) => dispatch({ type: "patch", patch: p });
  const setTitle = (v: string) => patch({ title: v });
  const setDescription = (v: string) => patch({ description: v });
  const setProjectId = (v: string) => dispatch({ type: "setProject", projectId: v });
  const setAssigneeId = (v: string) => patch({ assigneeId: v });
  const setDue = (v: string) => patch({ due: v });
  const setPriority = (v: Priority) => patch({ priority: v });
  const setStatus = (v: TaskStatus) => patch({ status: v });
  const setMilestoneId = (v: string) => patch({ milestoneId: v });
  const setCarryAttachments = (v: boolean) => patch({ carryAttachments: v });
  const setError = (v: string | null) => patch({ error: v });

  const projectOptions = visibleProjects.filter((p) => p.status !== "archived" && p.status !== "completed");
  const project = visibleProjects.find((p) => p.id === projectId);
  const assignable = can("tasks.assignOthers") ? (project?.memberIds ?? [meId]) : [meId];
  const assigneeOptions = Array.from(new Set([meId, ...assignable])).filter((id) => memberById(id)?.status === "active");
  const needsApproval = taskNeedsApproval(role, meId, assigneeId);
  const projectMilestones = milestones.filter((m) => m.projectId === projectId && m.status !== "completed");

  const submit = () => {
    if (!title.trim()) return setError("Add a task title.");
    if (!projectId) return setError("Choose a project you have access to.");
    if (!due) return setError("Set a deadline.");
    setError(null);
    const now = new Date().toISOString();
    const created = actions.addTask({
      projectId, milestoneId: milestoneId === "none" ? undefined : milestoneId, title: title.trim(), description,
      assigneeId, creatorId: meId, due: new Date(`${due}T17:00:00`).toISOString(), priority, status,
      approval: needsApproval ? "pending" : "not-required", requiresSubmission: false,
      attachments: carryAttachments ? (sourceMessage?.attachments ?? []) : [],
      source: sourceMessage ? { messageId: sourceMessage.id, conversationId: sourceMessage.conversationId, conversationName: conversation?.type === "direct" ? conversation.name : `#${conversation?.name}`, authorId: sourceMessage.authorId, excerpt: sourceMessage.body, sentAt: sourceMessage.sentAt } : undefined,
      submissions: [], comments: [], createdAt: now,
      activity: [{ id: `a-${Date.now()}`, actorId: meId, action: `${needsApproval ? "proposed" : "created"} this task${sourceMessage ? " from a message" : ""}${needsApproval ? " — awaiting manager approval" : ""}`, at: now }],
    });
    if (needsApproval) {
      actions.pushNotification({ kind: "approval", title: "Task proposal awaiting approval", body: `${created.key} · ${created.title}`, href: "/app/reviews", actorId: meId });
    } else if (assigneeId !== meId) {
      actions.pushNotification({ kind: "assignment", title: `Task assigned to ${memberById(assigneeId)?.name}`, body: `${created.key} · ${created.title}`, href: `/app/tasks/${created.id}`, actorId: meId });
    }
    toast.success(needsApproval ? "Task proposed — sent to a manager for approval" : "Task created", {
      description: `${created.key} · ${created.title}`,
    });
    onCreated?.(created);
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b p-5">
          <SheetTitle>{sourceMessage ? "Create task from message" : "Create task"}</SheetTitle>
          <SheetDescription>
            {sourceMessage ? "The task keeps a link to the original message so anyone can see why it was created." : "Add a task to a project you have access to."}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {sourceMessage && (
            <div className="rounded-lg border bg-muted/40 p-3">
              <div className="mb-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                <MessageSquareQuoteIcon className="h-3.5 w-3.5" />
                Original message · {conversation?.type === "direct" ? conversation.name : `#${conversation?.name}`}
              </div>
              <div className="flex gap-2.5">
                <UserAvatar memberId={sourceMessage.authorId} size="sm" />
                <div className="min-w-0">
                  <div className="text-xs"><span className="font-medium">{memberById(sourceMessage.authorId)?.name}</span> <span className="text-muted-foreground">· {fmtDate(sourceMessage.sentAt, "d MMM, HH:mm")}</span></div>
                  <p className="mt-0.5 text-sm">{sourceMessage.body}</p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="tf-title">Title</Label>
            <Input id="tf-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to be done?" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tf-desc">Description</Label>
            <Textarea id="tf-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Project</Label>
              <Select value={projectId} onValueChange={(v) => { setProjectId(v); setMilestoneId("none"); }}>
                <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                <SelectContent>
                  {projectOptions.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Milestone</Label>
              <Select value={milestoneId} onValueChange={setMilestoneId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No milestone</SelectItem>
                  {projectMilestones.map((m) => <SelectItem key={m.id} value={m.id}>{m.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Assignee</Label>
              <Select value={assigneeId} onValueChange={setAssigneeId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {assigneeOptions.map((id) => <SelectItem key={id} value={id}>{memberById(id)?.name}{id === meId ? " (me)" : ""}</SelectItem>)}
                </SelectContent>
              </Select>
              {!can("tasks.assignOthers") && <p className="text-[11px] text-muted-foreground">Your role can assign tasks to yourself.</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tf-due">Deadline</Label>
              <DatePicker id="tf-due" value={due} onChange={setDue} />
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(PRIORITY) as Priority[]).map((p) => <SelectItem key={p} value={p}>{PRIORITY[p].label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["todo", "in-progress", "blocked"] as TaskStatus[]).map((s) => <SelectItem key={s} value={s}>{TASK_STATUS[s].label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {sourceMessage?.attachments?.length ? (
            <label className="flex items-start gap-2.5 rounded-lg border p-3 text-sm">
              <Checkbox checked={carryAttachments} onCheckedChange={(v) => setCarryAttachments(v === true)} className="mt-0.5" />
              <span>
                <span className="font-medium">Attach files from the message</span>
                <span className="mt-1 flex flex-wrap gap-1.5">
                  {sourceMessage.attachments.map((a) => <span key={a.name} className="inline-flex items-center gap-1 rounded border bg-muted/50 px-1.5 py-0.5 text-xs"><PaperclipIcon className="h-3 w-3" />{a.name}</span>)}
                </span>
              </span>
            </label>
          ) : null}

          <div className={needsApproval ? "flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200" : "flex gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"}>
            {needsApproval ? <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2Icon className="mt-0.5 h-4 w-4 shrink-0" />}
            <p>
              {needsApproval
                ? "This workspace routes tasks proposed by your role to a manager. It will appear in project lists once approved."
                : "This task will be added to the project immediately."}
            </p>
          </div>

          {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
        </div>

        <SheetFooter className="flex-row items-center justify-between gap-2 border-t p-4 sm:justify-between">
          {sourceMessage ? (
            <Link to={`/app/inbox?c=${sourceMessage.conversationId}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => onOpenChange(false)}>
              <LinkIcon className="h-3 w-3" /> Linked to message
            </Link>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit}>{needsApproval ? "Propose task" : "Create task"}</Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
