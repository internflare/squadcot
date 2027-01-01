import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangleIcon, ArrowRightIcon, BookPlusIcon, CalendarClockIcon, ClipboardCheckIcon, FileTextIcon,
  FlagIcon, FolderKanbanIcon, FolderPlusIcon, ListChecksIcon, ListPlusIcon, MegaphoneIcon, MessageSquareIcon,
  RocketIcon, SendIcon, UserPlusIcon, GraduationCapIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EmptyState, MemberName, PageHeader, ProgressBar, ProjectStatusBadge, RoleBadge, SectionCard, StatCard, StateBadge,
  TaskStatusBadge, UserAvatar, StatusPill,
} from "@/polymet/components/shared";
import { DueText } from "@/polymet/components/task-views";
import { TaskFormSheet } from "@/polymet/components/task-form-sheet";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { daysUntil, fmtRelative, fmtShort, fromNow } from "@/polymet/lib/dates";
import { milestones, projectById, decisions } from "@/polymet/data/projects-data";
import { conversations } from "@/polymet/data/messages-data";
import { memberById } from "@/polymet/data/workspace-data";
import { myOnboarding } from "@/polymet/data/knowledge-data";
import { toast } from "sonner";

export function OverviewPage() {
  const ws = useWorkspace();
  const [taskOpen, setTaskOpen] = useState(false);
  const [k, setK] = useState(0);
  const { me, meId, visibleTasks, visibleProjects, can, role } = ws;

  const open = visibleTasks.filter((t) => !t.archived && t.status !== "completed");
  const mine = open.filter((t) => t.assigneeId === meId);
  const overdue = (can("tasks.viewAll") ? open : mine).filter((t) => daysUntil(t.due) < 0);
  const awaitingReview = visibleTasks.filter((t) => t.status === "in-review" && (can("work.review") ? true : t.assigneeId === meId));
  const awaitingApproval = visibleTasks.filter((t) => t.approval === "pending");
  const today = mine.filter((t) => daysUntil(t.due) <= 1).sort((a, b) => a.due.localeCompare(b.due));
  const projectIds = new Set(visibleProjects.map((p) => p.id));
  const upcomingMs = milestones.filter((m) => projectIds.has(m.projectId) && m.status !== "completed").sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
  const myReports = ws.reports.filter((r) => (can("reports.viewAll") ? true : r.authorId === meId));
  const pendingReports = myReports.filter((r) => (can("reports.review") ? r.status === "submitted" : ["due", "draft", "overdue", "returned"].includes(r.status) && r.authorId === meId));
  const convIds = new Set(ws.visibleConversations.map((c) => c.id));
  const recentMsgs = ws.messages.filter((m) => convIds.has(m.conversationId) && m.authorId !== meId).sort((a, b) => b.sentAt.localeCompare(a.sentAt)).slice(0, 5);
  const activity = visibleTasks.flatMap((t) => t.activity.map((a) => ({ ...a, task: t }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  const onboardingLeft = myOnboarding.filter((i) => !i.done);
  const team = ws.visibleMembers.filter((m) => m.status === "active" && m.id !== meId && m.role !== "supervisor").slice(0, 6);
  const activeProjects = visibleProjects.filter((p) => p.status === "active");

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<span className="flex items-center gap-2">{ws.workspace.company} · {ws.workspace.name} <RoleBadge role={role} /></span>}
        title={`${greeting}, ${me.name.replace("Dr. ", "").split(" ")[0]}`}
        description={role === "supervisor" ? "You're viewing work for the interns assigned to you. Company projects outside that scope are not shown." : `${mine.length} open tasks assigned to you${overdue.length ? `, ${overdue.length} overdue` : ""}.`}
        actions={
          <>
            <Button variant="outline" onClick={() => { setK((x) => x + 1); setTaskOpen(true); }}><ListPlusIcon className="h-4 w-4" />Create task</Button>
            {can("projects.create") && <Button asChild><Link to="/app/projects/new"><FolderPlusIcon className="h-4 w-4" />Create project</Link></Button>}
            {role === "supervisor" && <Button asChild><Link to="/app/supervisor"><GraduationCapIcon className="h-4 w-4" />Supervisor dashboard</Link></Button>}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {role !== "supervisor" && <StatCard label="Active projects" value={activeProjects.length} hint={`${visibleProjects.length} visible to you`} icon={FolderKanbanIcon} href="/app/projects" />}
        <StatCard label={role === "supervisor" ? "Intern open tasks" : "My open tasks"} value={role === "supervisor" ? open.length : mine.length} hint={`${today.length} due today or tomorrow`} icon={ListChecksIcon} href="/app/tasks" />
        <StatCard label="Overdue" value={overdue.length} hint={overdue[0] ? overdue[0].key : "Nothing overdue"} icon={AlertTriangleIcon} tone={overdue.length ? "danger" : "default"} href="/app/tasks?filter=overdue" />
        <StatCard label={can("work.review") ? "Awaiting your review" : "My work in review"} value={awaitingReview.length} hint={can("tasks.approve") ? `${awaitingApproval.length} task proposals to approve` : "Submitted work"} icon={ClipboardCheckIcon} tone="purple" href="/app/reviews" />
        {role === "supervisor" && <StatCard label="Reports awaiting feedback" value={ws.reports.filter((r) => ws.assignedInternIds.includes(r.authorId) && r.status === "submitted").length} hint="From assigned interns" icon={FileTextIcon} tone="warning" href="/app/reports" />}
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="mr-1 self-center text-xs font-medium text-muted-foreground">Quick actions</span>
        <Button size="sm" variant="secondary" asChild><Link to="/app/inbox?compose=1"><SendIcon className="h-3.5 w-3.5" />Send message</Link></Button>
        {can("reports.submit") && <Button size="sm" variant="secondary" asChild><Link to="/app/reports/new"><FileTextIcon className="h-3.5 w-3.5" />Submit report</Link></Button>}
        {can("members.invite") && <Button size="sm" variant="secondary" asChild><Link to="/app/settings/members?invite=1"><UserPlusIcon className="h-3.5 w-3.5" />Invite member</Link></Button>}
        {can("knowledge.manage") && <Button size="sm" variant="secondary" asChild><Link to="/app/knowledge/documents?new=1"><BookPlusIcon className="h-3.5 w-3.5" />Add knowledge item</Link></Button>}
      </div>

      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="space-y-4 lg:col-span-2">
          <SectionCard title={role === "supervisor" ? "Intern work due soon" : "My tasks for today"} description="Due today, tomorrow or overdue" action={<Button variant="ghost" size="sm" asChild><Link to="/app/tasks">All tasks<ArrowRightIcon className="h-3.5 w-3.5" /></Link></Button>} contentClassName="p-0">
            {(role === "supervisor" ? open.filter((t) => daysUntil(t.due) <= 2) : today).length === 0 ? (
              <EmptyState className="m-4" icon={ListChecksIcon} title="Nothing due today" description="Enjoy the focus time — or pick up something from your backlog." />
            ) : (
              <ul className="divide-y">
                {(role === "supervisor" ? open.filter((t) => daysUntil(t.due) <= 2) : today).map((t) => (
                  <li key={t.id}>
                    <Link to={`/app/tasks/${t.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{t.title}</p>
                        <p className="text-xs text-muted-foreground">{t.key} · {projectById(t.projectId)?.name}</p>
                      </div>
                      <TaskStatusBadge status={t.status} />
                      <div className="hidden w-24 text-right sm:block"><DueText iso={t.due} /></div>
                      {role === "supervisor" && <UserAvatar memberId={t.assigneeId} size="sm" />}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          {role !== "supervisor" && (
            <SectionCard title="Project progress" action={<Button variant="ghost" size="sm" asChild><Link to="/app/projects">View all<ArrowRightIcon className="h-3.5 w-3.5" /></Link></Button>} contentClassName="p-0">
              {activeProjects.length === 0 ? <EmptyState className="m-4" icon={FolderKanbanIcon} title="No active projects in this workspace" description={can("projects.create") ? "Create your first project to get started." : "You'll see projects here once you're added to one."} action={can("projects.create") ? <Button size="sm" asChild><Link to="/app/projects/new">Create project</Link></Button> : undefined} /> : (
                <ul className="divide-y">
                  {activeProjects.map((p) => (
                    <li key={p.id}>
                      <Link to={`/app/projects/${p.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3 hover:bg-muted/50 sm:grid-cols-[1.4fr_1fr_auto]">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{p.name}</p>
                          <p className="text-xs text-muted-foreground">Owner: {memberById(p.ownerId)?.name} · Due {fmtShort(p.due)}</p>
                        </div>
                        <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                          <ProgressBar value={p.progress} />
                          <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{p.progress}%</span>
                        </div>
                        <div className="col-start-2 row-start-1 sm:col-start-3"><ProjectStatusBadge status={p.status} /></div>
                      </Link>
                      {p.blockers.length > 0 && <p className="-mt-1 flex items-center gap-1 px-4 pb-2.5 text-xs text-amber-800 dark:text-amber-300"><AlertTriangleIcon className="h-3 w-3" />{p.blockers[0]}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          )}

          {can("tasks.approve") && (
            <SectionCard title="Tasks requiring approval" description="Proposed by team members according to your workflow" action={<Button variant="ghost" size="sm" asChild><Link to="/app/reviews">Review queue<ArrowRightIcon className="h-3.5 w-3.5" /></Link></Button>} contentClassName="p-0">
              {awaitingApproval.length === 0 ? <EmptyState className="m-4" icon={ClipboardCheckIcon} title="No proposals waiting" /> : (
                <ul className="divide-y">
                  {awaitingApproval.map((t) => (
                    <li key={t.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <Link to={`/app/tasks/${t.id}`} className="text-sm font-medium hover:text-primary">{t.title}</Link>
                        <p className="text-xs text-muted-foreground">Proposed by {memberById(t.creatorId)?.name} for {memberById(t.assigneeId)?.name}{t.source ? ` · from ${t.source.conversationName}` : ""}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => { actions.updateTask(t.id, () => ({ approval: "rejected", archived: true }), "rejected the proposed task"); toast("Proposal rejected", { description: t.key }); }}>Reject</Button>
                        <Button size="sm" onClick={() => { actions.updateTask(t.id, () => ({ approval: "approved" }), "approved the proposed task"); toast.success("Task approved and added to project", { description: t.key }); }}>Approve</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          )}

          <SectionCard title="Recent project activity" contentClassName="p-0">
            <ul className="divide-y">
              {activity.map((a) => (
                <li key={`${a.task.id}-${a.id}`} className="flex gap-3 px-4 py-2.5">
                  <UserAvatar memberId={a.actorId} size="sm" />
                  <p className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">{memberById(a.actorId)?.name}</span> <span className="text-muted-foreground">{a.action} ·</span>{" "}
                    <Link to={`/app/tasks/${a.task.id}`} className="font-medium hover:text-primary">{a.task.key}</Link>
                    <span className="block text-xs text-muted-foreground">{fromNow(a.at)}</span>
                  </p>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard title="Upcoming milestones" contentClassName="p-0">
            {upcomingMs.length === 0 ? <EmptyState className="m-4" icon={FlagIcon} title="No upcoming milestones" /> : (
              <ul className="divide-y">
                {upcomingMs.map((m) => (
                  <li key={m.id}>
                    <Link to={`/app/projects/${m.projectId}?tab=milestones`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-muted/50">
                      <FlagIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-purple" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{m.title}</p>
                        <p className="text-xs text-muted-foreground">{projectById(m.projectId)?.name}</p>
                        <div className="mt-1 flex items-center gap-2"><StateBadge state={m.status} /><DueText iso={m.due} /></div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Messages & mentions" action={<Button variant="ghost" size="sm" asChild><Link to="/app/inbox">Inbox<ArrowRightIcon className="h-3.5 w-3.5" /></Link></Button>} contentClassName="p-0">
            <ul className="divide-y">
              {recentMsgs.map((m) => {
                const c = conversations.find((x) => x.id === m.conversationId);
                const mention = m.body.includes(`@${me.name}`);
                return (
                  <li key={m.id}>
                    <Link to={`/app/inbox?c=${m.conversationId}`} className="flex gap-3 px-4 py-2.5 hover:bg-muted/50">
                      <UserAvatar memberId={m.authorId} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-xs"><span className="font-medium">{memberById(m.authorId)?.name}</span><span className="text-muted-foreground">in {c?.type === "direct" ? "DM" : `#${c?.name}`} · {fmtRelative(m.sentAt)}</span></p>
                        <p className="line-clamp-2 text-sm text-muted-foreground">{c?.confidential ? "Private message — open to view" : m.body}</p>
                        {mention && <StatusPill tone="progress" className="mt-1">Mentioned you</StatusPill>}
                      </div>
                    </Link>
                  </li>
                );
              })}
              {!recentMsgs.length && <EmptyState className="m-4" icon={MessageSquareIcon} title="No recent messages" />}
            </ul>
          </SectionCard>

          {(role === "intern" || role === "collaborator") && (
            <SectionCard title="Pending onboarding actions" action={<Button variant="ghost" size="sm" asChild><Link to="/app/onboarding">Open<ArrowRightIcon className="h-3.5 w-3.5" /></Link></Button>}>
              <div className="mb-3 flex items-center gap-2"><ProgressBar value={me.onboardingProgress ?? 0} /><span className="text-xs tabular-nums text-muted-foreground">{me.onboardingProgress ?? 0}%</span></div>
              <ul className="space-y-2">
                {onboardingLeft.map((i) => <li key={i.id} className="flex items-center gap-2 text-sm"><RocketIcon className="h-3.5 w-3.5 text-primary" />{i.title}{i.required && <span className="text-[11px] text-muted-foreground">· required</span>}</li>)}
              </ul>
            </SectionCard>
          )}
          {can("onboarding.manage") && (
            <SectionCard title="Onboarding in progress" action={<Button variant="ghost" size="sm" asChild><Link to="/app/onboarding">Manage<ArrowRightIcon className="h-3.5 w-3.5" /></Link></Button>}>
              <ul className="space-y-3">
                {ws.visibleMembers.filter((m) => m.onboardingProgress !== undefined && m.onboardingProgress < 100).map((m) => (
                  <li key={m.id} className="space-y-1">
                    <div className="flex items-center justify-between"><MemberName id={m.id} /><span className="text-xs tabular-nums text-muted-foreground">{m.status === "pending" ? "Access pending" : `${m.onboardingProgress}%`}</span></div>
                    <ProgressBar value={m.onboardingProgress ?? 0} tone="purple" />
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          <SectionCard title="Reports" action={<Button variant="ghost" size="sm" asChild><Link to="/app/reports">Open<ArrowRightIcon className="h-3.5 w-3.5" /></Link></Button>}>
            {pendingReports.length === 0 ? <p className="text-sm text-muted-foreground">You're up to date.</p> : (
              <ul className="space-y-2">
                {pendingReports.slice(0, 4).map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate"><span className="font-medium">{r.periodLabel}</span> <span className="text-muted-foreground">· {memberById(r.authorId)?.name}</span></span>
                    <StateBadge state={r.status} />
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          {role !== "supervisor" && (
            <SectionCard title="Team availability">
              <ul className="space-y-2.5">
                {team.map((m) => (
                  <li key={m.id} className="flex items-center gap-2.5">
                    <UserAvatar memberId={m.id} size="sm" showStatus />
                    <div className="min-w-0 flex-1"><p className="truncate text-sm">{m.name}</p><p className="truncate text-xs text-muted-foreground">{m.timezone}</p></div>
                    <span className="text-xs capitalize text-muted-foreground">{m.availability}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          {role !== "supervisor" && (
            <SectionCard title="Recent decisions" action={<Button variant="ghost" size="sm" asChild><Link to="/app/knowledge/decisions">All<ArrowRightIcon className="h-3.5 w-3.5" /></Link></Button>}>
              <ul className="space-y-3">
                {decisions.filter((d) => projectIds.has(d.projectId) && d.status === "accepted").slice(0, 3).map((d) => (
                  <li key={d.id} className="flex gap-2.5"><MegaphoneIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-purple" /><div><p className="text-sm font-medium leading-snug">{d.title}</p><p className="text-xs text-muted-foreground">{memberById(d.decidedBy)?.name} · {fromNow(d.at)}</p></div></li>
                ))}
              </ul>
            </SectionCard>
          )}
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground"><CalendarClockIcon className="h-3 w-3" />Times shown in your local time zone.</p>
        </div>
      </div>
      <TaskFormSheet key={k} open={taskOpen} onOpenChange={setTaskOpen} />
    </div>
  );
}
