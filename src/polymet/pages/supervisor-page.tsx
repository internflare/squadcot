import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangleIcon, ArrowRightIcon, Building2Icon, CalendarClockIcon, ClipboardCheckIcon, FileTextIcon, FlagIcon, GraduationCapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, PageHeader, PermissionDenied, ProgressBar, SectionCard, StatCard, StateBadge, UserAvatar } from "@/polymet/components/shared";
import { MemberPerformanceView } from "@/polymet/components/member-performance";
import { TaskTable } from "@/polymet/components/task-views";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtDate } from "@/polymet/lib/dates";
import { feedback, internshipObjectives } from "@/polymet/data/people-data";
import { extraEvents } from "@/polymet/data/misc-data";
import { memberById, members, workspaces } from "@/polymet/data/workspace-data";

export function SupervisorPage() {
  const { memberId } = useParams();
  const ws = useWorkspace();
  if (!ws.can("supervisor.area")) return <PermissionDenied />;

  const internIds = ws.role === "supervisor" ? ws.assignedInternIds : members.filter((m) => m.role === "intern" && m.status === "active").map((m) => m.id);
  if (memberId) {
    if (!internIds.includes(memberId)) return <PermissionDenied title="Not one of your assigned interns" description="Supervisors can only view interns assigned to them." />;
    return <InternDetail id={memberId} />;
  }

  const tasks = ws.visibleTasks.filter((t) => internIds.includes(t.assigneeId));
  const pendingReviews = tasks.filter((t) => t.status === "in-review");
  const reports = ws.reports.filter((r) => internIds.includes(r.authorId) && r.status === "submitted");
  const concerns = feedback.filter((f) => internIds.includes(f.memberId) && f.type === "concern");
  const checkIns = extraEvents.filter((e) => (e.type === "check-in" || e.type === "review") && e.memberIds.some((id) => internIds.includes(id)));

  return (
    <div className="space-y-5">
      <PageHeader title={ws.role === "supervisor" ? "Supervisor dashboard" : "Supervisor reviews"} description={ws.role === "supervisor" ? `${ws.me.organisation} · You see only the interns assigned to you and their work.` : "Internship progress, external supervisor feedback and completion."} />
      {ws.role === "supervisor" && (
        <div className="flex flex-wrap gap-2">
          {ws.myWorkspaces.map((w) => <span key={w.id} className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1.5 text-xs"><Building2Icon className="h-3.5 w-3.5 text-muted-foreground" />{w.company} · {w.name}{w.id === ws.workspaceId && <span className="font-medium text-primary">· current</span>}</span>)}
          {workspaces.length > ws.myWorkspaces.length && <span className="self-center text-xs text-muted-foreground">Other company workspaces are hidden.</span>}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Assigned interns" value={internIds.length} icon={GraduationCapIcon} />
        <StatCard label="Pending task reviews" value={pendingReviews.length} icon={ClipboardCheckIcon} tone="purple" href="/app/reviews" />
        <StatCard label="Reports awaiting feedback" value={reports.length} icon={FileTextIcon} tone="warning" href="/app/reports" />
        <StatCard label="Open concerns" value={concerns.length} icon={AlertTriangleIcon} tone={concerns.length ? "danger" : "default"} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-3 md:grid-cols-2">
            {internIds.map((id) => {
              const m = memberById(id)!;
              const obj = internshipObjectives[id] ?? [];
              const avg = obj.length ? Math.round(obj.reduce((s, o) => s + o.progress, 0) / obj.length) : 0;
              return (
                <Link key={id} to={`/app/supervisor/interns/${id}`} className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Card className="h-full shadow-xs transition hover:border-primary/40">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3"><UserAvatar memberId={id} size="lg" showStatus /><div className="min-w-0"><p className="font-medium">{m.name}</p><p className="truncate text-xs text-muted-foreground">{m.title}</p></div></div>
                      <div className="mt-4 flex justify-between text-xs"><span className="text-muted-foreground">Objectives progress</span><span className="tabular-nums font-medium">{avg}%</span></div>
                      <ProgressBar value={avg} tone="purple" className="mt-1" />
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                        <span className="rounded border px-1.5 py-0.5">{tasks.filter((t) => t.assigneeId === id && t.status !== "completed").length} open tasks</span>
                        {feedback.some((f) => f.memberId === id && f.type === "concern") && <StateBadge state="at-risk" />}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
          <SectionCard title="Work awaiting your review" contentClassName="p-0">
            {pendingReviews.length === 0 ? <EmptyState className="m-4" title="Nothing to review" /> : <ul className="divide-y">{pendingReviews.map((t) => <li key={t.id}><Link to={`/app/tasks/${t.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"><UserAvatar memberId={t.assigneeId} size="sm" /><span className="min-w-0 flex-1 truncate text-sm">{t.title}</span><ArrowRightIcon className="h-4 w-4 text-muted-foreground" /></Link></li>)}</ul>}
          </SectionCard>
          <SectionCard title="Reports awaiting feedback" contentClassName="p-0">
            {reports.length === 0 ? <p className="p-4 text-sm text-muted-foreground">All caught up.</p> : <ul className="divide-y">{reports.map((r) => <li key={r.id}><Link to={`/app/reports?open=${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"><UserAvatar memberId={r.authorId} size="sm" /><span className="flex-1 text-sm">{memberById(r.authorId)?.name} · {r.periodLabel}</span><StateBadge state={r.status} /></Link></li>)}</ul>}
          </SectionCard>
        </div>
        <div className="space-y-4">
          <SectionCard title="Upcoming check-ins & reviews">
            <ul className="space-y-3">{checkIns.map((e) => <li key={e.id} className="flex gap-2.5"><CalendarClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div><p className="text-sm font-medium">{e.title}</p><p className="text-xs text-muted-foreground">{fmtDate(e.date, "EEE d MMM")} · {e.time}–{e.endTime}</p></div></li>)}</ul>
          </SectionCard>
          <SectionCard title="Performance concerns">
            {concerns.length === 0 ? <p className="text-sm text-muted-foreground">None recorded.</p> : <ul className="space-y-3">{concerns.map((f) => <li key={f.id} className="rounded-md border border-red-200 bg-red-50/60 p-2.5 text-sm dark:border-red-900 dark:bg-red-950/30"><p className="text-xs font-medium">{memberById(f.memberId)?.name} · {fmtDate(f.at)}</p><p className="mt-0.5">{f.body}</p></li>)}</ul>}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function InternDetail({ id }: { id: string }) {
  const ws = useWorkspace();
  const m = memberById(id)!;
  const tasks = ws.tasks.filter((t) => t.assigneeId === id && (ws.role !== "supervisor" || ws.visibleTasks.some((v) => v.id === t.id)));
  const reports = ws.reports.filter((r) => r.authorId === id);
  const concerns = feedback.filter((f) => f.memberId === id && f.type === "concern");
  return (
    <div>
      <PageHeader title="Intern detail" description={`${m.name} · ${m.title}`} actions={<>
        <Button variant="outline" asChild><Link to="/app/supervisor">All interns</Link></Button>
        {ws.role === "supervisor" && <Button variant="outline" onClick={() => toast.success("Escalation sent to Internflare placement team", { description: "The employer is copied. You'll receive a case reference by email." })}><FlagIcon className="h-4 w-4" />Escalate to Internflare</Button>}
      </>} />
      <Tabs defaultValue="performance">
        <TabsList className="mb-4 h-9 max-w-full justify-start overflow-x-auto"><TabsTrigger value="performance">Progress & feedback</TabsTrigger><TabsTrigger value="tasks">Tasks & submissions</TabsTrigger><TabsTrigger value="reports">Reports</TabsTrigger><TabsTrigger value="concerns">Concerns ({concerns.length})</TabsTrigger></TabsList>
        <TabsContent value="performance"><MemberPerformanceView member={m} /></TabsContent>
        <TabsContent value="tasks"><TaskTable tasks={tasks} emptyLabel="No tasks shared with you" /></TabsContent>
        <TabsContent value="reports">
          <SectionCard title="Reports" contentClassName="p-0"><ul className="divide-y">{reports.map((r) => <li key={r.id}><Link to={`/app/reports?open=${r.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-muted/50"><span className="text-sm capitalize">{r.frequency} · {r.periodLabel}</span><StateBadge state={r.status} /></Link></li>)}</ul></SectionCard>
        </TabsContent>
        <TabsContent value="concerns">
          <SectionCard title="Concerns & escalation records">{concerns.length === 0 ? <p className="text-sm text-muted-foreground">No concerns recorded.</p> : <ul className="space-y-3">{concerns.map((f) => <li key={f.id} className="rounded-md border p-3 text-sm"><p className="text-xs text-muted-foreground">{memberById(f.authorId)?.name} · {fmtDate(f.at)} · escalated to employer</p><p className="mt-1">{f.body}</p></li>)}</ul>}</SectionCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
