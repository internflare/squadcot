import { useReducer } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangleIcon, ArchiveIcon, FileIcon, FlagIcon, ListPlusIcon, MessageSquareIcon, TargetIcon, UploadIcon, UserMinusIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  AvatarStack, EmptyState, MemberName, PermissionDenied, PriorityBadge, ProgressBar, ProjectStatusBadge, RoleBadge, SectionCard, StateBadge, TaskStatusBadge, UserAvatar,
} from "@/polymet/components/shared";
import { DueText, TaskBoard, TaskTable } from "@/polymet/components/task-views";
import { TaskFormSheet } from "@/polymet/components/task-form-sheet";
import { MessageThread } from "@/polymet/components/message-thread";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { daysUntil, fmtDate, fmtShort, fromNow, toDate } from "@/polymet/lib/dates";
import { decisions, milestonesFor, projects } from "@/polymet/data/projects-data";
import { conversations } from "@/polymet/data/messages-data";
import { memberById } from "@/polymet/data/workspace-data";
import { docs } from "@/polymet/data/knowledge-data";
import type { Message, Milestone } from "@/polymet/lib/types";

interface ProjectDetailState {
  taskOpen: boolean;
  k: number;
  msOpen: Milestone | null;
  taskMsg: Message | null;
}
type ProjectDetailAction =
  | { type: "patch"; patch: Partial<ProjectDetailState> }
  | { type: "kUpdate"; update: (k: number) => number };
const projectDetailInitial: ProjectDetailState = { taskOpen: false, k: 0, msOpen: null, taskMsg: null };
function projectDetailReducer(state: ProjectDetailState, action: ProjectDetailAction): ProjectDetailState {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
    case "kUpdate": return { ...state, k: action.update(state.k) };
  }
}

export function ProjectDetailPage() {
  const { projectId } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "overview";
  const ws = useWorkspace();
  const [state, dispatch] = useReducer(projectDetailReducer, projectDetailInitial);
  const { taskOpen, k, msOpen, taskMsg } = state;
  const setTaskOpen = (value: boolean) => dispatch({ type: "patch", patch: { taskOpen: value } });
  const setK = (update: (k: number) => number) => dispatch({ type: "kUpdate", update });
  const setMsOpen = (value: Milestone | null) => dispatch({ type: "patch", patch: { msOpen: value } });
  const setTaskMsg = (value: Message | null) => dispatch({ type: "patch", patch: { taskMsg: value } });

  const project = ws.visibleProjects.find((p) => p.id === projectId);
  if (!project) {
    const exists = projects.some((p) => p.id === projectId);
    return <PermissionDenied title={exists ? "You don't have access to this project" : "Project not found"} description={exists ? "This project belongs to another workspace or is restricted to its members." : "It may have been removed or the link is incorrect."} />;
  }

  const tasks = ws.visibleTasks.filter((t) => t.projectId === project.id && !t.archived);
  const ms = milestonesFor(project.id);
  const conv = conversations.find((c) => c.projectId === project.id);
  const msgs = conv ? ws.messages.filter((m) => m.conversationId === conv.id) : [];
  const files = [
    ...tasks.flatMap((t) => t.submissions.flatMap((s) => s.files.map((f) => ({ ...f, source: `${t.key} · v${s.version}`, by: s.submittedBy, at: s.submittedAt })))),
    ...msgs.flatMap((m) => (m.attachments ?? []).map((f) => ({ ...f, source: `#${conv?.name}`, by: m.authorId, at: m.sentAt }))),
  ];
  const projectDocs = docs.filter((d) => d.projectId === project.id);
  const activity = tasks.flatMap((t) => t.activity.map((a) => ({ ...a, task: t }))).sort((a, b) => b.at.localeCompare(a.at));
  const reports = ws.reports.filter((r) => r.projectIds.includes(project.id) && (ws.can("reports.viewAll") || r.authorId === ws.meId));
  const canManage = ws.can("projects.manage") || project.ownerId === ws.meId;
  const done = tasks.filter((t) => t.status === "completed").length;
  const isReadOnly = project.status === "archived";

  const span = [toDate(project.start).getTime(), toDate(project.due).getTime()];
  const pos = (iso: string) => Math.max(0, Math.min(100, ((toDate(iso).getTime() - span[0]) / (span[1] - span[0])) * 100));
  const todayPos = pos(new Date().toISOString());

  return (
    <div>
      <div className="flex flex-col gap-4 pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("flex h-7 w-7 items-center justify-center rounded-md text-[10px] font-bold text-white", project.color)}>{project.key}</span>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{project.name}</h1>
            <ProjectStatusBadge status={project.status} />
            <PriorityBadge priority={project.priority} />
          </div>
          <p className="mt-1.5 max-w-3xl text-sm text-muted-foreground">{project.description}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">Owner <MemberName id={project.ownerId} /></span>
            <span>{fmtShort(project.start)} → {fmtDate(project.due)}</span>
            <AvatarStack ids={project.memberIds} max={6} size="xs" />
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          {conv && <Button variant="outline" onClick={() => setParams({ tab: "discussion" })}><MessageSquareIcon className="h-4 w-4" />Discussion</Button>}
          {canManage && !isReadOnly && <Button variant="outline" asChild><Link to={`/app/projects/${project.id}/edit`}>Edit project</Link></Button>}
                    {!isReadOnly && <Button onClick={() => { setK((x) => x + 1); setTaskOpen(true); }}><ListPlusIcon className="h-4 w-4" />Create task</Button>}
        </div>
      </div>
      {isReadOnly && <div className="mb-4 flex items-center gap-2 rounded-lg border bg-muted/50 px-4 py-2.5 text-sm"><ArchiveIcon className="h-4 w-4" />This project is archived. History, decisions and deliverables are retained read-only.</div>}

      <Tabs value={tab} onValueChange={(v) => setParams({ tab: v })}>
        <div className="-mx-1 overflow-x-auto px-1">
          <TabsList className="h-9">
            {["overview", "tasks", "board", "timeline", "milestones", "files", "discussion", "activity", "reports", ...(canManage ? ["settings"] : [])].map((t) => (
              <TabsTrigger key={t} value={t} className="capitalize">{t === "files" ? "Files & deliverables" : t === "activity" ? "Activity history" : t}</TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
            <div className="space-y-4 lg:col-span-2">
              <SectionCard title="Progress">
                <div className="flex items-end justify-between"><span className="text-3xl font-semibold tabular-nums">{project.progress}%</span><span className="text-xs text-muted-foreground">{done} of {tasks.length} visible tasks complete</span></div>
                <ProgressBar value={project.progress} className="mt-2 h-2" />
                <div className="mt-4 grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
                  {(["todo", "in-progress", "in-review", "changes-requested", "blocked", "completed"] as const).map((s) => (
                    <div key={s} className="flex min-w-0 flex-col items-center rounded-md border p-2"><div className="text-lg font-semibold tabular-nums">{tasks.filter((t) => t.status === s).length}</div><TaskStatusBadge status={s} className="max-w-full shrink whitespace-normal text-center leading-tight" /></div>
                  ))}
                </div>
              </SectionCard>
              <SectionCard title="Objectives">
                <ul className="space-y-2">{project.objectives.map((o) => <li key={o} className="flex gap-2 text-sm"><TargetIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{o}</li>)}</ul>
                {project.workstreams.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{project.workstreams.map((w) => <span key={w} className="rounded border bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">{w}</span>)}</div>}
              </SectionCard>
              <SectionCard title="Upcoming deadlines" contentClassName="p-0">
                <ul className="divide-y">
                  {tasks.filter((t) => t.status !== "completed").sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5).map((t) => (
                    <li key={t.id}><Link to={`/app/tasks/${t.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50"><span className="min-w-0 flex-1 truncate text-sm">{t.title}</span><UserAvatar memberId={t.assigneeId} size="xs" /><DueText iso={t.due} /></Link></li>
                  ))}
                </ul>
              </SectionCard>
            </div>
            <div className="space-y-4">
              <SectionCard title="Blockers">
                {project.blockers.length === 0 && !tasks.some((t) => t.status === "blocked") ? <p className="text-sm text-muted-foreground">No blockers reported.</p> : (
                  <ul className="space-y-2.5">
                    {project.blockers.map((b) => <li key={b} className="flex gap-2 text-sm"><AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />{b}</li>)}
                    {tasks.filter((t) => t.status === "blocked").map((t) => <li key={t.id} className="text-sm"><Link to={`/app/tasks/${t.id}`} className="font-medium hover:text-primary">{t.key}</Link> <span className="text-muted-foreground">— {t.blockedReason}</span></li>)}
                  </ul>
                )}
              </SectionCard>
              <SectionCard title="Milestones">
                <ul className="space-y-3">{ms.map((m) => <li key={m.id}><button onClick={() => setMsOpen(m)} className="w-full text-left"><div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{m.title}</span><StateBadge state={m.status} /></div><ProgressBar value={m.progress} tone="purple" className="mt-1.5" /></button></li>)}</ul>
              </SectionCard>
              <SectionCard title="Recent activity">
                <ul className="space-y-2.5">{activity.slice(0, 5).map((a) => <li key={`${a.task.id}${a.id}`} className="text-xs"><span className="font-medium">{memberById(a.actorId)?.name}</span> <span className="text-muted-foreground">{a.action} · {fromNow(a.at)}</span></li>)}</ul>
              </SectionCard>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="tasks" className="mt-4"><TaskTable tasks={tasks} showProject={false} /></TabsContent>
        <TabsContent value="board" className="mt-4">
          <p className="mb-3 text-xs text-muted-foreground">Drag cards between permitted statuses, or use each card's menu. Columns reflect this workspace's configured workflow.</p>
          <TaskBoard tasks={tasks} />
        </TabsContent>

        <TabsContent value="timeline" className="mt-4">
          <SectionCard title="Timeline" description="Milestone schedule from start to target date. Dependencies and automated scheduling are not enabled for this workspace.">
            <div className="overflow-x-auto">
              <div className="relative min-w-[640px]">
                <div className="mb-2 flex justify-between text-[11px] text-muted-foreground"><span>{fmtShort(project.start)}</span><span>{fmtShort(project.due)}</span></div>
                <div className="pointer-events-none absolute bottom-0 top-6 w-px bg-primary" style={{ left: `${todayPos}%` }}><span className="absolute -top-1 -translate-x-1/2 rounded bg-primary px-1 text-[10px] font-medium text-primary-foreground">Today</span></div>
                <ul className="space-y-2 pt-3">
                  {ms.map((m) => {
                    const l = pos(m.start), r = pos(m.due);
                    const tone = { completed: "bg-emerald-500", "in-progress": "bg-primary", "at-risk": "bg-amber-500", overdue: "bg-red-500", upcoming: "bg-stone-300 dark:bg-stone-600" }[m.status];
                    return (
                      <li key={m.id} className="relative h-9 rounded bg-muted/40">
                        <button onClick={() => setMsOpen(m)} className={cn("absolute top-1 flex h-7 items-center overflow-hidden rounded px-2 text-left text-xs font-medium text-white shadow-xs hover:opacity-90", tone)} style={{ left: `${l}%`, width: `${Math.max(r - l, 8)}%` }} aria-label={`${m.title}, ${m.status}`}>
                          <span className="truncate">{m.title}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
              {[["bg-emerald-500", "Completed"], ["bg-primary", "In progress"], ["bg-amber-500", "At risk"], ["bg-red-500", "Overdue"], ["bg-stone-300", "Upcoming"]].map(([c, l]) => <span key={l} className="flex items-center gap-1"><span className={cn("h-2.5 w-2.5 rounded-sm", c)} />{l}</span>)}
            </div>
          </SectionCard>
        </TabsContent>

        <TabsContent value="milestones" className="mt-4">
          <div className="grid gap-3 md:grid-cols-2">
            {ms.map((m) => {
              const mt = tasks.filter((t) => t.milestoneId === m.id);
              return (
                <button key={m.id} onClick={() => setMsOpen(m)} className="rounded-lg border bg-card p-4 text-left shadow-xs transition hover:border-primary/40">
                  <div className="flex items-start justify-between gap-2"><span className="flex items-center gap-2 font-medium"><FlagIcon className="h-4 w-4 text-brand-purple" />{m.title}</span><StateBadge state={m.status} /></div>
                  <p className="mt-1 text-sm text-muted-foreground">{m.description}</p>
                  <div className="mt-3 flex items-center gap-2"><ProgressBar value={m.progress} tone="purple" /><span className="text-xs tabular-nums">{m.progress}%</span></div>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground"><span>{mt.length} tasks · Owner {memberById(m.ownerId)?.name}</span>{m.status === "completed" ? <span>Done {fmtShort(m.due)}</span> : <DueText iso={m.due} />}</div>
                </button>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="files" className="mt-4 space-y-4">
          <SectionCard title="Deliverables & files" action={!isReadOnly && <Button size="sm" variant="outline" onClick={() => toast.info("File uploads connect to company storage", { description: "Storage integration pending — attach files via task submissions for now." })}><UploadIcon className="h-3.5 w-3.5" />Upload</Button>} contentClassName="p-0">
            {files.length === 0 ? <EmptyState className="m-4" icon={FileIcon} title="No files yet" /> : (
              <ul className="divide-y">{files.map((f, i) => <li key={`${f.name}${i}`} className="flex items-center gap-3 px-4 py-2.5"><FileIcon className="h-4 w-4 text-muted-foreground" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{f.name}</p><p className="text-xs text-muted-foreground">{f.source} · {memberById(f.by)?.name} · {fromNow(f.at)}</p></div><span className="text-xs text-muted-foreground">{f.size}</span></li>)}</ul>
            )}
          </SectionCard>
          <SectionCard title="Project documentation" contentClassName="p-0">
            {projectDocs.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No linked documentation.</p> : <ul className="divide-y">{projectDocs.map((d) => <li key={d.id}><Link to={`/app/knowledge/documents?doc=${d.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50"><span className="min-w-0 flex-1 text-sm font-medium">{d.title}</span><StateBadge state={d.status} /></Link></li>)}</ul>}
          </SectionCard>
        </TabsContent>

        <TabsContent value="discussion" className="mt-4">
          {conv ? (
            <div className="flex h-[600px] flex-col overflow-hidden rounded-lg border bg-card">
              <div className="flex items-center justify-between border-b px-4 py-2.5"><p className="text-sm font-semibold">#{conv.name}</p><Button variant="ghost" size="sm" asChild><Link to={`/app/inbox?c=${conv.id}`}>Open in inbox</Link></Button></div>
              <MessageThread conversation={conv} messages={msgs} onCreateTask={setTaskMsg} />
            </div>
          ) : <EmptyState icon={MessageSquareIcon} title="No project conversation" description="A manager can create a project-linked channel from the inbox." />}
        </TabsContent>

        <TabsContent value="activity" className="mt-4">
          <SectionCard title="Activity history" description="Retained permanently — including actions by former members." contentClassName="p-0">
            <ol className="divide-y">{activity.map((a) => <li key={`${a.task.id}${a.id}`} className="flex gap-3 px-4 py-2.5"><UserAvatar memberId={a.actorId} size="sm" /><div className="text-sm"><span className="font-medium">{memberById(a.actorId)?.name}</span> <span className="text-muted-foreground">{a.action}</span> · <Link to={`/app/tasks/${a.task.id}`} className="font-medium hover:text-primary">{a.task.key}</Link><p className="text-xs text-muted-foreground">{fmtDate(a.at, "d MMM yyyy, HH:mm")}</p></div></li>)}
              {decisions.filter((d) => d.projectId === project.id).map((d) => <li key={d.id} className="flex gap-3 bg-violet-50/40 px-4 py-2.5 dark:bg-violet-950/10"><UserAvatar memberId={d.decidedBy} size="sm" /><div className="text-sm"><span className="font-medium">{memberById(d.decidedBy)?.name}</span> <span className="text-muted-foreground">recorded decision</span> “{d.title}”<p className="text-xs text-muted-foreground">{fmtDate(d.at)}</p></div></li>)}
            </ol>
          </SectionCard>
        </TabsContent>

        <TabsContent value="reports" className="mt-4">
          <SectionCard title="Reports referencing this project" contentClassName="p-0">
            {reports.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No reports you can view.</p> : <ul className="divide-y">{reports.map((r) => <li key={r.id}><Link to={`/app/reports?open=${r.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50"><UserAvatar memberId={r.authorId} size="sm" /><span className="min-w-0 flex-1 text-sm"><span className="font-medium">{memberById(r.authorId)?.name}</span> <span className="text-muted-foreground">· {r.frequency} · {r.periodLabel}</span></span><StateBadge state={r.status} /></Link></li>)}</ul>}
          </SectionCard>
        </TabsContent>

        {canManage && (
          <TabsContent value="settings" className="mt-4 space-y-4">
            <SectionCard title="Members" contentClassName="p-0">
              <ul className="divide-y">
                {project.memberIds.map((id) => (
                  <li key={id} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="flex-1"><MemberName id={id} sub={memberById(id)?.title} /></div>
                    {memberById(id) && <RoleBadge role={memberById(id)!.role} />}
                    {id !== project.ownerId && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild><Button variant="ghost" size="sm" className="text-destructive"><UserMinusIcon className="h-3.5 w-3.5" />Remove</Button></AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader><AlertDialogTitle>Remove {memberById(id)?.name} from {project.name}?</AlertDialogTitle><AlertDialogDescription>They'll lose access to this project. Their completed work, comments, submissions and decisions stay in the project history. {tasks.filter((t) => t.assigneeId === id && t.status !== "completed").length} open tasks will need reassignment.</AlertDialogDescription></AlertDialogHeader>
                          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => toast.success("Member removed from project", { description: "Outstanding tasks moved to the owner for reassignment." })}>Remove member</AlertDialogAction></AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </li>
                ))}
              </ul>
            </SectionCard>
            <SectionCard title="Workflow & visibility">
              <div className="space-y-3">
                <label className="flex items-center justify-between gap-3 text-sm"><span><span className="font-medium">Require manager approval for proposed tasks</span><span className="block text-xs text-muted-foreground">Applies to interns, supervisors and collaborators</span></span><Switch defaultChecked /></label>
                <label className="flex items-center justify-between gap-3 text-sm"><span><span className="font-medium">Require submission before completion</span><span className="block text-xs text-muted-foreground">Tasks with deliverables must be reviewed</span></span><Switch defaultChecked /></label>
                <div className="text-sm"><Label>Visibility</Label><p className="text-xs capitalize text-muted-foreground">{project.visibility}</p></div>
              </div>
            </SectionCard>
            <SectionCard title="Archive project">
              <p className="mb-3 text-sm text-muted-foreground">Archiving makes the project read-only. All tasks, files, conversations and decisions are retained.</p>
              <AlertDialog>
                <AlertDialogTrigger asChild><Button variant="outline" disabled={isReadOnly}><ArchiveIcon className="h-4 w-4" />Archive project</Button></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader><AlertDialogTitle>Archive {project.name}?</AlertDialogTitle><AlertDialogDescription>The project becomes read-only for everyone. Nothing is deleted.</AlertDialogDescription></AlertDialogHeader>
                  <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => toast.success("Project archived")}>Archive</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </SectionCard>
          </TabsContent>
        )}
      </Tabs>

      <Sheet open={!!msOpen} onOpenChange={(o) => !o && setMsOpen(null)}>
        <SheetContent className="w-full sm:max-w-md">
          {msOpen && (
            <>
              <SheetHeader><SheetTitle className="flex items-center gap-2"><FlagIcon className="h-4 w-4 text-brand-purple" />{msOpen.title}</SheetTitle><SheetDescription>{msOpen.description}</SheetDescription></SheetHeader>
              <div className="mt-5 space-y-4 text-sm">
                <div className="flex items-center gap-2"><StateBadge state={msOpen.status} />{daysUntil(msOpen.due) < 0 && msOpen.status !== "completed" && <span className="text-xs font-medium text-red-700">Past due date</span>}</div>
                <dl className="grid grid-cols-2 gap-3">
                  <div><dt className="text-xs text-muted-foreground">Start</dt><dd>{fmtDate(msOpen.start)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Due</dt><dd>{fmtDate(msOpen.due)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Owner</dt><dd><MemberName id={msOpen.ownerId} /></dd></div>
                  <div><dt className="text-xs text-muted-foreground">Progress</dt><dd>{msOpen.progress}%</dd></div>
                </dl>
                <div><p className="mb-1 text-xs text-muted-foreground">Deliverables</p><ul className="list-inside list-disc">{msOpen.deliverables.map((d) => <li key={d}>{d}</li>)}</ul></div>
                <div><p className="mb-1 text-xs text-muted-foreground">Tasks</p><ul className="space-y-1.5">{tasks.filter((t) => t.milestoneId === msOpen.id).map((t) => <li key={t.id}><Link to={`/app/tasks/${t.id}`} className="flex items-center justify-between gap-2 hover:text-primary"><span className="truncate">{t.title}</span><TaskStatusBadge status={t.status} /></Link></li>)}</ul></div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
      <TaskFormSheet key={`t${k}`} open={taskOpen} onOpenChange={setTaskOpen} defaultProjectId={project.id} />
      {taskMsg && <TaskFormSheet key={taskMsg.id} open onOpenChange={(o) => !o && setTaskMsg(null)} sourceMessage={taskMsg} />}
    </div>
  );
}
