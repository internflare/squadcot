import { useReducer } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { CheckIcon, FilePlusIcon, FileTextIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, MemberName, PageHeader, StatCard, StateBadge, UserAvatar } from "@/polymet/components/shared";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtDate, fmtShort } from "@/polymet/lib/dates";
import { memberById } from "@/polymet/data/workspace-data";
import { projectById } from "@/polymet/data/projects-data";
import type { Report, ReportStatus } from "@/polymet/lib/types";
import { AlertTriangleIcon, ClockIcon, EyeIcon, CheckCircle2Icon } from "lucide-react";

interface ReportsState {
  status: "all" | ReportStatus;
  person: string;
  project: string;
  freq: string;
  feedback: string;
}

type ReportsAction = { type: "patch"; patch: Partial<ReportsState> };

function reportsReducer(state: ReportsState, action: ReportsAction): ReportsState {
  switch (action.type) {
    case "patch":
      return { ...state, ...action.patch };
    default:
      return state;
  }
}

export function ReportsPage() {
  const ws = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [state, dispatch] = useReducer(reportsReducer, {
    status: "all",
    person: "all",
    project: "all",
    freq: "all",
    feedback: "",
  });
  const { status, person, project, freq, feedback } = state;
  const patch = (p: Partial<ReportsState>) => dispatch({ type: "patch", patch: p });

  const scope = ws.reports.filter((r) => ws.can("reports.viewAll") || r.authorId === ws.meId || (ws.role === "supervisor" && ws.assignedInternIds.includes(r.authorId)));
  const list = scope
    .filter((r) => status === "all" || r.status === status)
    .filter((r) => person === "all" || r.authorId === person)
    .filter((r) => project === "all" || r.projectIds.includes(project))
    .filter((r) => freq === "all" || r.frequency === freq)
    .sort((a, b) => b.due.localeCompare(a.due));
  const open = scope.find((r) => r.id === params.get("open"));
  const canReview = (r: Report) => ws.can("reports.review") && r.authorId !== ws.meId && (ws.role !== "supervisor" || ws.assignedInternIds.includes(r.authorId));
  const c = (s: ReportStatus) => scope.filter((r) => r.status === s).length;

  const decide = (r: Report, decision: "approved" | "returned") => {
    if (decision === "returned" && !feedback.trim()) return toast.error("Add feedback explaining what to change.");
    actions.upsertReport({ ...r, status: decision, reviewerId: ws.meId, history: [...r.history, { at: new Date().toISOString(), actorId: ws.meId, action: decision === "approved" ? "approved" : "requested changes", note: feedback || undefined }] });
    patch({ feedback: "" });
    toast.success(decision === "approved" ? "Report approved" : "Report returned for changes");
  };

  return (
    <div>
      <PageHeader title="Reports" description="Daily and weekly progress reports. Schedules and required fields are configured per workspace." actions={<>{ws.can("reports.configure") && <Button variant="outline" asChild><Link to="/app/settings/reporting">Schedules</Link></Button>}{ws.can("reports.submit") && <Button asChild><Link to="/app/reports/new"><FilePlusIcon className="h-4 w-4" />Submit report</Link></Button>}</>} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Due" value={c("due") + c("draft")} icon={ClockIcon} />
        <StatCard label="Overdue" value={c("overdue")} icon={AlertTriangleIcon} tone={c("overdue") ? "danger" : "default"} />
        <StatCard label="Awaiting review" value={c("submitted")} icon={EyeIcon} tone="purple" />
        <StatCard label="Approved" value={c("approved")} hint={`${c("returned")} returned`} icon={CheckCircle2Icon} />
      </div>
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="-mx-1 overflow-x-auto px-1">
          <Tabs value={status} onValueChange={(v) => patch({ status: v as typeof status })}>
            <TabsList className="h-9">{(["all", "due", "draft", "overdue", "submitted", "returned", "approved"] as const).map((s) => <TabsTrigger key={s} value={s} className="capitalize">{s === "submitted" ? "Awaiting review" : s}</TabsTrigger>)}</TabsList>
          </Tabs>
        </div>
        <div className="flex flex-wrap gap-2">
          {scope.some((r) => r.authorId !== ws.meId) && <Select value={person} onValueChange={(v) => patch({ person: v })}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-44" aria-label="Person"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Everyone</SelectItem>{Array.from(new Set(scope.map((r) => r.authorId))).map((id) => <SelectItem key={id} value={id}>{memberById(id)?.name}</SelectItem>)}</SelectContent></Select>}
          <Select value={project} onValueChange={(v) => patch({ project: v })}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-44" aria-label="Project"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All projects</SelectItem>{ws.visibleProjects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
          <Select value={freq} onValueChange={(v) => patch({ freq: v })}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-32" aria-label="Period"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any period</SelectItem><SelectItem value="daily">Daily</SelectItem><SelectItem value="weekly">Weekly</SelectItem></SelectContent></Select>
        </div>
      </div>

      {list.length === 0 ? <EmptyState icon={FileTextIcon} title="No reports here" description="Reports matching these filters will appear here." /> : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="min-w-[180px]">Author</TableHead><TableHead>Period</TableHead><TableHead>Projects</TableHead><TableHead>Due</TableHead><TableHead>Status</TableHead><TableHead className="w-24"><span className="sr-only">Action</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {list.map((r) => (
                <TableRow key={r.id}>
                  <TableCell><MemberName id={r.authorId} sub={memberById(r.authorId)?.title} /></TableCell>
                  <TableCell className="text-sm"><span className="capitalize">{r.frequency}</span> · {r.periodLabel}<p className="text-xs text-muted-foreground">{fmtShort(r.periodStart)}–{fmtShort(r.periodEnd)}</p></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.projectIds.map((p) => projectById(p)?.name).join(", ")}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{fmtDate(r.due, "d MMM, HH:mm")}</TableCell>
                  <TableCell><StateBadge state={r.status} /></TableCell>
                  <TableCell>
                    {r.authorId === ws.meId && ["due", "draft", "returned", "overdue"].includes(r.status)
                      ? <Button size="sm" asChild><Link to={`/app/reports/new?id=${r.id}`}>{r.status === "returned" ? "Revise" : "Write"}</Link></Button>
                      : <Button size="sm" variant="outline" disabled={!r.submittedAt} onClick={() => setParams({ open: r.id })}>{canReview(r) && r.status === "submitted" ? "Review" : "Open"}</Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Sheet open={!!open} onOpenChange={(o) => !o && setParams({})}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {open && (
            <>
              <SheetHeader><SheetTitle className="flex items-center gap-2"><UserAvatar memberId={open.authorId} size="sm" />{memberById(open.authorId)?.name} · {open.periodLabel}</SheetTitle><SheetDescription className="flex items-center gap-2"><span className="capitalize">{open.frequency} report</span> · submitted {open.submittedAt && fmtDate(open.submittedAt, "d MMM, HH:mm")} <StateBadge state={open.status} /></SheetDescription></SheetHeader>
              <dl className="mt-5 space-y-4 text-sm">
                {([["Completed work", open.completed], ["Progress against objectives", open.progress], ["Work in progress", open.inProgress], ["Blockers & challenges", open.blockers], ["Support required", open.support], ["Next steps", open.nextSteps]] as const).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-xs font-semibold text-muted-foreground">{k}</dt><dd className="mt-0.5 whitespace-pre-wrap">{v}</dd></div>)}
                {open.taskIds && <div><dt className="text-xs font-semibold text-muted-foreground">Related tasks</dt><dd className="mt-1 flex flex-wrap gap-1.5">{open.taskIds.map((id) => <Link key={id} to={`/app/tasks/${id}`} className="rounded border px-1.5 py-0.5 text-xs hover:border-primary/50">{ws.tasks.find((t) => t.id === id)?.key}</Link>)}</dd></div>}
              </dl>
              {canReview(open) && open.status === "submitted" && (
                <div className="mt-6 space-y-3 rounded-lg border bg-violet-50/40 p-4 dark:bg-violet-950/10">
                  <p className="text-sm font-medium">Your review</p>
                  <Textarea rows={3} value={feedback} onChange={(e) => patch({ feedback: e.target.value })} placeholder="Feedback (required to request changes)" aria-label="Report feedback" />
                  <div className="flex justify-end gap-2"><Button variant="outline" className="bg-background" onClick={() => decide(open, "returned")}><RotateCcwIcon className="h-4 w-4" />Request changes</Button><Button onClick={() => decide(open, "approved")}><CheckIcon className="h-4 w-4" />Approve</Button></div>
                </div>
              )}
              <div className="mt-6">
                <p className="mb-2 text-xs font-semibold text-muted-foreground">Review history</p>
                <ol className="space-y-2 border-l pl-4">{open.history.map((h, i) => <li key={i} className="text-sm"><span className="font-medium">{memberById(h.actorId)?.name}</span> <span className="text-muted-foreground">{h.action} · {fmtDate(h.at, "d MMM, HH:mm")}</span>{h.note && <p className="text-xs">“{h.note}”</p>}</li>)}</ol>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
