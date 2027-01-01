import { useReducer, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ArchiveIcon, BanIcon, CheckIcon, ExternalLinkIcon, FileIcon, LinkIcon, MessageSquareQuoteIcon, PaperclipIcon,
  RotateCcwIcon, SendIcon, ShieldQuestionIcon, UploadIcon, XCircleIcon, XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  MemberName, PermissionDenied, PRIORITY, PriorityBadge, SectionCard, StateBadge, TASK_STATUS, TaskStatusBadge, UserAvatar,
} from "@/polymet/components/shared";
import { DueText, useAllowedStatuses } from "@/polymet/components/task-views";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtDate, fromNow } from "@/polymet/lib/dates";
import { projectById, milestones } from "@/polymet/data/projects-data";
import { memberById } from "@/polymet/data/workspace-data";
import type { Priority, Submission, Task, TaskStatus } from "@/polymet/lib/types";

export function TaskDetailPage() {
  const { taskId } = useParams();
  const ws = useWorkspace();
  const task = ws.visibleTasks.find((t) => t.id === taskId);
  if (!task) return <PermissionDenied title="Task not available" description="This task doesn't exist or belongs to a project you can't access." />;
  return <TaskDetail task={task} />;
}

interface TaskDetailState {
  comment: string;
  blockOpen: boolean;
  blockReason: string;
  note: string;
  link: string;
  files: string[];
  feedback: string;
  reviewError: string;
}

type TaskDetailAction =
  | { type: "patch"; patch: Partial<TaskDetailState> }
  | { type: "addFiles"; names: string[] }
  | { type: "removeFile"; name: string };

function taskDetailReducer(state: TaskDetailState, action: TaskDetailAction): TaskDetailState {
  switch (action.type) {
    case "patch":
      return { ...state, ...action.patch };
    case "addFiles":
      return { ...state, files: [...state.files, ...action.names] };
    case "removeFile":
      return { ...state, files: state.files.filter((y) => y !== action.name) };
  }
}

function TaskDetail({ task }: { task: Task }) {
  const ws = useWorkspace();
  const project = projectById(task.projectId)!;
  const milestone = milestones.find((m) => m.id === task.milestoneId);
  const allowed = useAllowedStatuses(task);
  const isAssignee = task.assigneeId === ws.meId;
  const canReview = (ws.can("work.review") && (task.reviewerId === ws.meId || ws.can("tasks.approve") || ws.role === "supervisor")) && !isAssignee;
  const canEdit = ws.can("projects.manage") || task.creatorId === ws.meId;
  const [state, dispatch] = useReducer(taskDetailReducer, {
    comment: "",
    blockOpen: false,
    blockReason: "",
    note: "",
    link: "",
    files: [] as string[],
    feedback: "",
    reviewError: "",
  });
  const { comment, blockOpen, blockReason, note, link, files, feedback, reviewError } = state;
  const patch = (p: Partial<TaskDetailState>) => dispatch({ type: "patch", patch: p });
  const setComment = (v: string) => patch({ comment: v });
  const setBlockOpen = (v: boolean) => patch({ blockOpen: v });
  const setBlockReason = (v: string) => patch({ blockReason: v });
  const setNote = (v: string) => patch({ note: v });
  const setLink = (v: string) => patch({ link: v });
  const setFiles = (updater: string[]) => patch({ files: updater });
  const addFiles = (names: string[]) => dispatch({ type: "addFiles", names });
  const removeFile = (name: string) => dispatch({ type: "removeFile", name });
  const setFeedback = (v: string) => patch({ feedback: v });
  const setReviewError = (v: string) => patch({ reviewError: v });
  const fileRef = useRef<HTMLInputElement>(null);

  const latest = task.submissions.at(-1);
  const canSubmit = isAssignee && task.requiresSubmission && task.approval !== "pending" && !["in-review", "completed"].includes(task.status);

  const setStatus = (s: TaskStatus) => {
    if (s === "blocked") return setBlockOpen(true);
    actions.updateTask(task.id, () => ({ status: s, blockedReason: undefined }), `changed status to ${TASK_STATUS[s].label}`);
    toast.success(`Status changed to ${TASK_STATUS[s].label}`);
  };

  const submitWork = () => {
    if (!note.trim() && !link && !files.length) return toast.error("Add a note, link or file before submitting.");
    const sub: Submission = { id: `sub-${Date.now()}`, taskId: task.id, version: task.submissions.length + 1, submittedBy: ws.meId, submittedAt: new Date().toISOString(), note, links: link ? [link] : [], files: files.map((f) => ({ name: f, size: "—" })), status: "submitted" };
    actions.updateTask(task.id, (t) => ({ submissions: [...t.submissions, sub], status: "in-review" }), `submitted version ${sub.version} for review`);
    actions.pushNotification({ kind: "submission", title: `${ws.me.name} submitted v${sub.version}`, body: `${task.key} · ${task.title}`, href: `/app/tasks/${task.id}`, actorId: ws.meId });
    setNote(""); setLink(""); setFiles([]);
    toast.success(`Version ${sub.version} submitted`, { description: "Your reviewer has been notified. Previous versions are kept." });
  };

  const review = (decision: "approved" | "changes-requested" | "rejected") => {
    if (decision !== "approved" && !feedback.trim()) return setReviewError("Feedback is required when requesting changes or rejecting.");
    setReviewError("");
    const now = new Date().toISOString();
    actions.updateTask(task.id, (t) => ({
      submissions: t.submissions.map((s) => (s.id === latest?.id ? { ...s, status: decision, reviewerId: ws.meId, reviewedAt: now, feedback: feedback || "Approved." } : s)),
      status: decision === "approved" ? "completed" : decision === "changes-requested" ? "changes-requested" : "todo",
    }), decision === "approved" ? "approved the submission" : decision === "changes-requested" ? "requested changes" : "rejected the submission");
    setFeedback("");
    toast.success(decision === "approved" ? "Submission approved — task completed" : decision === "changes-requested" ? "Changes requested" : "Submission rejected");
  };

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Link to={`/app/projects/${project.id}`} className="font-medium hover:text-foreground">{project.name}</Link><span>/</span><span>{task.key}</span>
        {task.archived && <StateBadge state="archived" />}
      </div>
      <div className="flex flex-col gap-3 pb-5 lg:flex-row lg:items-start lg:justify-between">
        <h1 className="max-w-3xl text-xl font-semibold tracking-tight sm:text-2xl">{task.title}</h1>
        <div className="flex flex-wrap gap-2">
          {allowed.includes("blocked") && task.status !== "blocked" && <Button variant="outline" onClick={() => setBlockOpen(true)}><BanIcon className="h-4 w-4" />Mark blocked</Button>}
          {isAssignee && !task.requiresSubmission && allowed.includes("in-review") && task.status !== "in-review" && task.status !== "completed" && <Button onClick={() => setStatus("in-review")}><SendIcon className="h-4 w-4" />Submit for review</Button>}
          {ws.can("tasks.archive") && !task.archived && (
            <AlertDialog>
              <AlertDialogTrigger asChild><Button variant="outline"><ArchiveIcon className="h-4 w-4" />Archive</Button></AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader><AlertDialogTitle>Archive {task.key}?</AlertDialogTitle><AlertDialogDescription>The task is hidden from active lists but its history, submissions and source message link are retained.</AlertDialogDescription></AlertDialogHeader>
                <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { actions.updateTask(task.id, () => ({ archived: true }), "archived this task"); toast.success("Task archived"); }}>Archive</AlertDialogAction></AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {task.approval === "pending" && (
        <div className="mb-4 flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100 sm:flex-row sm:items-center">
          <ShieldQuestionIcon className="h-5 w-5 shrink-0" />
          <div className="flex-1 text-sm"><p className="font-medium">Proposed task awaiting manager approval</p><p className="text-xs opacity-80">Proposed by {memberById(task.creatorId)?.name}. It won't appear in project lists or boards until approved.</p></div>
          {ws.can("tasks.approve") && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="bg-background" onClick={() => { actions.updateTask(task.id, () => ({ approval: "changes-requested" }), "requested changes to the proposal"); toast("Changes requested from proposer"); }}>Request changes</Button>
              <Button size="sm" variant="outline" className="bg-background" onClick={() => { actions.updateTask(task.id, () => ({ approval: "rejected", archived: true }), "rejected the proposal"); toast("Proposal rejected"); }}>Reject</Button>
              <Button size="sm" onClick={() => { actions.updateTask(task.id, () => ({ approval: "approved" }), "approved the proposed task"); toast.success("Approved — task added to project"); }}>Approve</Button>
            </div>
          )}
        </div>
      )}
      {task.status === "blocked" && task.blockedReason && <div className="mb-4 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"><BanIcon className="mt-0.5 h-4 w-4 shrink-0" /><span><span className="font-medium">Blocked:</span> {task.blockedReason}</span></div>}

      <div className="grid gap-4 xl:grid-cols-3 [&>*]:min-w-0">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          <SectionCard title="Description">
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{task.description || <span className="text-muted-foreground">No description.</span>}</p>
            {task.instructions && <div className="mt-4 rounded-md border bg-muted/40 p-3"><p className="text-xs font-semibold">Submission instructions</p><p className="mt-1 text-sm">{task.instructions}</p></div>}
            {task.deliverables && <div className="mt-3"><p className="text-xs font-semibold text-muted-foreground">Required deliverables</p><ul className="mt-1 flex flex-wrap gap-1.5">{task.deliverables.map((d) => <li key={d} className="whitespace-nowrap rounded border bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">{d}</li>)}</ul></div>}
            {task.attachments.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{task.attachments.map((a) => <span key={a.name} className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs"><PaperclipIcon className="h-3 w-3" />{a.name}</span>)}</div>}
          </SectionCard>

          {task.source && (
            <SectionCard title={<span className="flex items-center gap-1.5"><MessageSquareQuoteIcon className="h-4 w-4 text-brand-purple" />Created from a message</span>} action={<Button variant="outline" size="sm" asChild><Link to={`/app/inbox?c=${task.source.conversationId}`}><ExternalLinkIcon className="h-3.5 w-3.5" />View original</Link></Button>}>
              <div className="flex gap-3 rounded-md border-l-4 border-brand-purple bg-muted/30 p-3">
                <UserAvatar memberId={task.source.authorId} size="sm" />
                <div className="min-w-0"><p className="text-xs"><span className="font-medium">{memberById(task.source.authorId)?.name}</span> <span className="text-muted-foreground">in {task.source.conversationName} · {fmtDate(task.source.sentAt, "d MMM, HH:mm")}</span></p><p className="mt-0.5 text-sm">{task.source.excerpt}</p></div>
              </div>
            </SectionCard>
          )}

          {task.requiresSubmission && (
            <SectionCard title="Submissions" description="Every version and review is kept — nothing is overwritten.">
              {canSubmit && (
                <div className="mb-5 space-y-3 rounded-lg border border-dashed p-4">
                  <p className="text-sm font-medium">{task.status === "changes-requested" ? `Resubmit (version ${task.submissions.length + 1})` : "Submit your work"}</p>
                  {task.status === "changes-requested" && latest?.feedback && <p className="rounded bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"><span className="font-semibold">Reviewer feedback:</span> {latest.feedback}</p>}
                  <div className="space-y-1.5"><Label htmlFor="sub-note">Summary / response</Label><Textarea id="sub-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you do? What should the reviewer check?" /></div>
                  <div className="space-y-1.5"><Label htmlFor="sub-link">Link (optional)</Label><Input id="sub-link" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" /></div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => addFiles(Array.from(e.target.files ?? []).map((f) => f.name))} />
                    <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><UploadIcon className="h-3.5 w-3.5" />Attach files</Button>
                    {files.map((f) => <span key={f} className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs">{f}<button onClick={() => removeFile(f)} aria-label={`Remove ${f}`}><XIcon className="h-3 w-3" /></button></span>)}
                    <Button size="sm" className="ml-auto" onClick={submitWork}><SendIcon className="h-3.5 w-3.5" />Submit for review</Button>
                  </div>
                </div>
              )}
              {task.submissions.length === 0 ? <p className="text-sm text-muted-foreground">No submissions yet.</p> : (
                <ol className="space-y-3">
                  {[...task.submissions].reverse().map((s) => (
                    <li key={s.id} className="rounded-lg border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm"><span className="rounded bg-muted px-1.5 text-xs font-semibold">v{s.version}</span><MemberName id={s.submittedBy} /><span className="text-xs text-muted-foreground">{fmtDate(s.submittedAt, "d MMM, HH:mm")}</span></span>
                        <StateBadge state={s.status} />
                      </div>
                      {s.note && <p className="mt-2 text-sm">{s.note}</p>}
                      <div className="mt-2 flex flex-wrap gap-2">
                        {s.links.map((l) => <a key={l} href={l} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs text-brand-purple hover:underline"><LinkIcon className="h-3 w-3" />{l.replace("https://", "")}</a>)}
                        {s.files.map((f) => <span key={f.name} className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs"><FileIcon className="h-3 w-3" />{f.name} <span className="text-muted-foreground">{f.size}</span></span>)}
                      </div>
                      {s.feedback && <div className="mt-3 flex gap-2 rounded-md bg-muted/50 p-2.5"><UserAvatar memberId={s.reviewerId} size="xs" /><p className="text-xs"><span className="font-medium">{memberById(s.reviewerId)?.name}</span> <span className="text-muted-foreground">· {s.reviewedAt && fromNow(s.reviewedAt)}</span><br />{s.feedback}</p></div>}
                    </li>
                  ))}
                </ol>
              )}
              {canReview && latest?.status === "submitted" && (
                <div className="mt-4 space-y-3 rounded-lg border bg-violet-50/40 p-4 dark:bg-violet-950/10">
                  <p className="text-sm font-medium">Review version {latest.version}</p>
                  <Textarea rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Feedback for the contributor (required to request changes or reject)" aria-label="Review feedback" />
                  {reviewError && <p className="text-xs text-destructive" role="alert">{reviewError}</p>}
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button variant="outline" className="bg-background" onClick={() => review("rejected")}><XCircleIcon className="h-4 w-4" />Reject</Button>
                    <Button variant="outline" className="bg-background" onClick={() => review("changes-requested")}><RotateCcwIcon className="h-4 w-4" />Request changes</Button>
                    <Button onClick={() => review("approved")}><CheckIcon className="h-4 w-4" />Approve</Button>
                  </div>
                </div>
              )}
            </SectionCard>
          )}

          <SectionCard title={`Comments (${task.comments.length})`}>
            <ul className="space-y-4">
              {task.comments.map((c) => <li key={c.id} className="flex gap-3"><UserAvatar memberId={c.authorId} size="sm" /><div className="min-w-0"><p className="text-xs"><span className="font-medium">{memberById(c.authorId)?.name}</span> <span className="text-muted-foreground">· {fromNow(c.at)}</span></p><p className="text-sm">{c.body}</p></div></li>)}
            </ul>
            <div className="mt-4 flex gap-3">
              <UserAvatar memberId={ws.meId} size="sm" />
              <div className="min-w-0 flex-1 space-y-2">
                <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add a comment… use @ to mention" aria-label="Add comment" />
                <div className="flex justify-end"><Button size="sm" disabled={!comment.trim()} onClick={() => { actions.updateTask(task.id, (t) => ({ comments: [...t.comments, { id: `cm-${Date.now()}`, authorId: ws.meId, body: comment, at: new Date().toISOString() }] })); setComment(""); }}>Comment</Button></div>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Activity history">
            <ol className="relative space-y-3 border-l pl-4">
              {[...task.activity].reverse().map((a) => <li key={a.id} className="text-sm"><span className="absolute -left-1 mt-1.5 h-2 w-2 rounded-full bg-border" /><span className="font-medium">{memberById(a.actorId)?.name}</span> <span className="text-muted-foreground">{a.action}</span><p className="text-xs text-muted-foreground">{fmtDate(a.at, "d MMM yyyy, HH:mm")}</p></li>)}
            </ol>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard title="Details">
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3"><dt className="shrink-0 text-muted-foreground">Status</dt><dd className="flex min-w-0 flex-1 justify-end">
                {allowed.length ? (
                  <Select value={task.status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                    <SelectTrigger className="h-8 w-full max-w-[11rem]" aria-label="Change status"><SelectValue /></SelectTrigger>
                    <SelectContent>{Array.from(new Set([task.status, ...allowed])).map((s) => <SelectItem key={s} value={s}>{TASK_STATUS[s].label}</SelectItem>)}</SelectContent>
                  </Select>
                ) : <TaskStatusBadge status={task.status} />}
              </dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="shrink-0 text-muted-foreground">Assignee</dt><dd className="flex min-w-0 flex-1 justify-end">
                {ws.can("tasks.assignOthers") && canEdit ? (
                  <Select value={task.assigneeId} onValueChange={(v) => { actions.updateTask(task.id, () => ({ assigneeId: v }), `reassigned to ${memberById(v)?.name}`); actions.pushNotification({ kind: "assignment", title: `Task reassigned to ${memberById(v)?.name}`, body: `${task.key} · ${task.title}`, href: `/app/tasks/${task.id}` }); toast.success(`Reassigned to ${memberById(v)?.name}`); }}>
                    <SelectTrigger className="h-8 w-full max-w-[11rem]" aria-label="Reassign"><SelectValue /></SelectTrigger>
                    <SelectContent>{project.memberIds.filter((id) => memberById(id)?.status === "active").map((id) => <SelectItem key={id} value={id}>{memberById(id)?.name}</SelectItem>)}</SelectContent>
                  </Select>
                ) : <MemberName id={task.assigneeId} />}
              </dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="shrink-0 text-muted-foreground">Priority</dt><dd className="flex min-w-0 flex-1 justify-end">
                {canEdit ? (
                  <Select value={task.priority} onValueChange={(v) => actions.updateTask(task.id, () => ({ priority: v as Priority }), `changed priority to ${v}`)}>
                    <SelectTrigger className="h-8 w-full max-w-[11rem]" aria-label="Priority"><SelectValue /></SelectTrigger>
                    <SelectContent>{(Object.keys(PRIORITY) as Priority[]).map((p) => <SelectItem key={p} value={p}>{PRIORITY[p].label}</SelectItem>)}</SelectContent>
                  </Select>
                ) : <PriorityBadge priority={task.priority} />}
              </dd></div>
              <div className="flex justify-between gap-3"><dt className="shrink-0 text-muted-foreground">Deadline</dt><dd className="min-w-0 text-right"><p>{fmtDate(task.due, "d MMM yyyy, HH:mm")}</p><DueText iso={task.due} done={task.status === "completed"} /></dd></div>
              <div className="flex justify-between gap-3"><dt className="shrink-0 text-muted-foreground">Project</dt><dd className="min-w-0 text-right break-words"><Link to={`/app/projects/${project.id}`} className="hover:text-primary">{project.name}</Link></dd></div>
              <div className="flex justify-between gap-3"><dt className="shrink-0 text-muted-foreground">Milestone</dt><dd className="min-w-0 text-right break-words">{milestone?.title ?? "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="shrink-0 text-muted-foreground">Creator</dt><dd className="min-w-0 text-right break-words"><MemberName id={task.creatorId} /></dd></div>
              <div className="flex justify-between gap-3"><dt className="shrink-0 text-muted-foreground">Reviewer</dt><dd className="min-w-0 text-right break-words">{task.reviewerId ? <MemberName id={task.reviewerId} /> : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="shrink-0 text-muted-foreground">Approval</dt><dd className="min-w-0 text-right break-words"><StateBadge state={task.approval} /></dd></div>
              <div className="flex justify-between gap-3"><dt className="shrink-0 text-muted-foreground">Created</dt><dd className="min-w-0 text-right break-words">{fmtDate(task.createdAt)}</dd></div>
            </dl>
          </SectionCard>
        </div>
      </div>

      <Dialog open={blockOpen} onOpenChange={setBlockOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Mark {task.key} as blocked</DialogTitle><DialogDescription>Explain what's blocking progress so your manager can help.</DialogDescription></DialogHeader>
          <Textarea rows={3} value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="e.g. Waiting on API credentials from IT" aria-label="Blocked reason" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlockOpen(false)}>Cancel</Button>
            <Button disabled={!blockReason.trim()} onClick={() => { actions.updateTask(task.id, () => ({ status: "blocked", blockedReason: blockReason }), `marked blocked: ${blockReason}`); setBlockOpen(false); setBlockReason(""); toast("Task marked blocked"); }}>Mark blocked</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
