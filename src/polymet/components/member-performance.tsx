import { useReducer } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { AwardIcon, CheckCircle2Icon, DatabaseIcon, EyeOffIcon, LockIcon, MessageSquarePlusIcon, TargetIcon, TrendingUpIcon, GraduationCapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { MemberName, ProgressBar, RoleBadge, SectionCard, StatCard, StateBadge, StatusPill, UserAvatar } from "@/polymet/components/shared";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { daysUntil, fmtDate, fmtShort } from "@/polymet/lib/dates";
import { feedback as seedFeedback, goals, internshipObjectives, kpiResults, kpis } from "@/polymet/data/people-data";
import { memberById } from "@/polymet/data/workspace-data";
import type { Feedback, Member } from "@/polymet/lib/types";
import { ListChecksIcon, AlertTriangleIcon, FileTextIcon } from "lucide-react";

const FB_TONE: Record<Feedback["type"], "success" | "warning" | "review" | "info" | "danger"> = { praise: "success", improvement: "warning", review: "review", "check-in": "info", concern: "danger" };

export function KpiValue({ value, unit, target }: { value: number; unit: string; target: number }) {
  const met = value >= target;
  return (
    <span className="inline-flex items-baseline gap-1">
      <span className="text-lg font-semibold tabular-nums">{unit === "%" ? `${value}%` : unit === "rating" ? value.toFixed(1) : value}</span>
      <span className="text-[11px] text-muted-foreground">target {unit === "%" ? `${target}%` : target}</span>
      <span className={cn("text-[11px] font-medium", met ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400")}>{met ? "· met" : "· below"}</span>
    </span>
  );
}

interface MemberPerformanceState {
  fb: Feedback[];
  open: boolean;
  type: Feedback["type"];
  body: string;
  priv: boolean;
  assessOpen: boolean;
}
type MemberPerformanceAction =
  | { type: "patch"; patch: Partial<MemberPerformanceState> }
  | { type: "fbUpdate"; update: (fb: Feedback[]) => Feedback[] };
function memberPerformanceInitial(member: Member): MemberPerformanceState {
  return {
    fb: seedFeedback.filter((f) => f.memberId === member.id),
    open: false,
    type: "check-in",
    body: "",
    priv: false,
    assessOpen: false,
  };
}
function memberPerformanceReducer(state: MemberPerformanceState, action: MemberPerformanceAction): MemberPerformanceState {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
    case "fbUpdate": return { ...state, fb: action.update(state.fb) };
  }
}

/** Evidence-based performance record. Private notes only render for permitted viewers. */
export function MemberPerformanceView({ member }: { member: Member }) {
  const ws = useWorkspace();
  const [state, dispatch] = useReducer(memberPerformanceReducer, undefined, () => memberPerformanceInitial(member));
  const { fb, open, type, body, priv, assessOpen } = state;
  const setFb = (update: (fb: Feedback[]) => Feedback[]) => dispatch({ type: "fbUpdate", update });
  const setOpen = (value: boolean) => dispatch({ type: "patch", patch: { open: value } });
  const setType = (value: Feedback["type"]) => dispatch({ type: "patch", patch: { type: value } });
  const setBody = (value: string) => dispatch({ type: "patch", patch: { body: value } });
  const setPriv = (value: boolean) => dispatch({ type: "patch", patch: { priv: value } });
  const setAssessOpen = (value: boolean) => dispatch({ type: "patch", patch: { assessOpen: value } });

  const canPrivate = ws.can("performance.privateNotes") && member.id !== ws.meId;
  const canRecord = ws.can("performance.record") && member.id !== ws.meId;
  const visibleFb = fb.filter((f) => !f.private || canPrivate).sort((a, b) => b.at.localeCompare(a.at));
  const hiddenCount = fb.length - visibleFb.length;
  const results = kpiResults.filter((r) => r.memberId === member.id);
  const myGoals = goals.filter((g) => g.memberId === member.id);
  const tasks = ws.tasks.filter((t) => t.assigneeId === member.id);
  const completed = tasks.filter((t) => t.status === "completed");
  const overdue = tasks.filter((t) => t.status !== "completed" && daysUntil(t.due) < 0);
  const reports = ws.reports.filter((r) => r.authorId === member.id);
  const objectives = internshipObjectives[member.id];

  const save = () => {
    if (!body.trim()) return;
    setFb((x) => [{ id: `fb-${Date.now()}`, memberId: member.id, authorId: ws.meId, type, body, at: new Date().toISOString(), private: priv }, ...x]);
    setOpen(false); setBody("");
    toast.success(type === "concern" ? "Concern recorded and escalated to the employer" : "Feedback recorded");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center">
        <UserAvatar memberId={member.id} size="lg" />
        <div className="flex-1"><div className="flex items-center gap-2"><Link to={`/app/people/${member.id}`} className="text-lg font-semibold hover:text-primary">{member.name}</Link><RoleBadge role={member.role} /></div><p className="text-sm text-muted-foreground">{member.title}{member.supervisorId && ` · Supervisor: ${memberById(member.supervisorId)?.name}`}</p></div>
        {canRecord && <div className="flex gap-2"><Button variant="outline" onClick={() => setOpen(true)}><MessageSquarePlusIcon className="h-4 w-4" />Record feedback</Button>{member.role === "intern" && <Button onClick={() => setAssessOpen(true)}><GraduationCapIcon className="h-4 w-4" />Completion assessment</Button>}</div>}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Assigned work" value={tasks.length} hint="All visible tasks" icon={ListChecksIcon} />
        <StatCard label="Completed" value={completed.length} icon={CheckCircle2Icon} />
        <StatCard label="Overdue" value={overdue.length} icon={AlertTriangleIcon} tone={overdue.length ? "danger" : "default"} />
        <StatCard label="Reports submitted" value={reports.filter((r) => r.submittedAt).length} hint={`${reports.filter((r) => r.status === "overdue").length} overdue`} icon={FileTextIcon} tone="purple" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SectionCard title="KPI results" description="Each measure shows its data source and period. No composite scores or rankings are calculated.">
            {results.length === 0 ? <p className="text-sm text-muted-foreground">No KPI data for this period yet.</p> : (
              <ul className="divide-y">
                {results.map((r) => {
                  const k = kpis.find((x) => x.id === r.kpiId)!;
                  return (
                    <li key={r.kpiId} className="grid gap-1 py-3 sm:grid-cols-[1.2fr_1fr]">
                      <div><p className="text-sm font-medium">{k.name}</p><p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"><DatabaseIcon className="h-3 w-3" />{k.source} · {r.period}</p></div>
                      <div className="sm:text-right"><KpiValue value={r.value} unit={k.unit} target={k.target} /><p className="text-xs text-muted-foreground">{r.evidence}</p></div>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Feedback history" action={hiddenCount > 0 ? <span className="flex items-center gap-1 text-xs text-muted-foreground"><EyeOffIcon className="h-3 w-3" />{hiddenCount} private note{hiddenCount > 1 ? "s" : ""} hidden</span> : undefined}>
            {visibleFb.length === 0 ? <p className="text-sm text-muted-foreground">No feedback recorded.</p> : (
              <ul className="space-y-4">
                {visibleFb.map((f) => (
                  <li key={f.id} className="flex gap-3">
                    <UserAvatar memberId={f.authorId} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-medium">{memberById(f.authorId)?.name}</span><StatusPill tone={FB_TONE[f.type]} className="capitalize">{f.type}</StatusPill>{f.private && <StatusPill tone="muted" icon={LockIcon}>Private</StatusPill>}<span className="text-muted-foreground">{fmtDate(f.at)}{f.period && ` · ${f.period}`}</span></div>
                      <p className="mt-1 text-sm">{f.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <div className="space-y-4">
          {objectives && (
            <SectionCard title="Internship objectives">
              <ul className="space-y-3">{objectives.map((o) => <li key={o.title}><div className="mb-1 flex justify-between gap-2 text-sm"><span>{o.title}</span><span className="tabular-nums text-muted-foreground">{o.progress}%</span></div><ProgressBar value={o.progress} tone="purple" /></li>)}</ul>
            </SectionCard>
          )}
          <SectionCard title="Goals">
            {myGoals.length === 0 ? <p className="text-sm text-muted-foreground">No goals set.</p> : (
              <ul className="space-y-3">{myGoals.map((g) => <li key={g.id}><div className="flex items-start justify-between gap-2"><span className="flex gap-1.5 text-sm"><TargetIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />{g.title}</span><StateBadge state={g.status} /></div><div className="mt-1.5 flex items-center gap-2"><ProgressBar value={g.progress} /><span className="text-xs tabular-nums text-muted-foreground">{fmtShort(g.due)}</span></div></li>)}</ul>
            )}
          </SectionCard>
          <SectionCard title="Achievements & improvement areas">
            <ul className="space-y-2 text-sm">
              {visibleFb.filter((f) => f.type === "praise").map((f) => <li key={f.id} className="flex gap-2"><AwardIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{f.body}</li>)}
              {visibleFb.filter((f) => f.type === "improvement").map((f) => <li key={f.id} className="flex gap-2"><TrendingUpIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />{f.body}</li>)}
              {!visibleFb.some((f) => f.type === "praise" || f.type === "improvement") && <li className="text-muted-foreground">Nothing recorded yet.</li>}
            </ul>
          </SectionCard>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Record feedback for {member.name}</DialogTitle><DialogDescription>Feedback is part of the member's performance record. Base it on observable work.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label>Type</Label><Select value={type} onValueChange={(v) => setType(v as Feedback["type"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="check-in">Check-in</SelectItem><SelectItem value="praise">Praise / achievement</SelectItem><SelectItem value="improvement">Improvement area</SelectItem><SelectItem value="review">Formal review</SelectItem><SelectItem value="concern">Concern / escalation</SelectItem></SelectContent></Select></div>
            <div className="space-y-1.5"><Label htmlFor="fb-body">Notes</Label><Textarea id="fb-body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></div>
            {type === "concern" && <p className="rounded-md bg-red-50 p-2.5 text-xs text-red-900 dark:bg-red-950/40 dark:text-red-200">Concerns notify the employer's manager{ws.role === "supervisor" ? " and can be escalated to Internflare" : ""}.</p>}
            <label className="flex items-center justify-between text-sm"><span><span className="font-medium">Private note</span><span className="block text-xs text-muted-foreground">Visible only to managers, admins and assigned supervisors</span></span><Switch checked={priv} onCheckedChange={setPriv} /></label>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!body.trim()} onClick={save}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <InternshipAssessmentDialog open={assessOpen} onOpenChange={setAssessOpen} member={member} />
    </div>
  );
}

interface InternshipAssessmentState {
  rating: string;
  recommend: string;
  outcome: string;
  portfolio: boolean;
  notes: string;
}
type InternshipAssessmentAction = { type: "patch"; patch: Partial<InternshipAssessmentState> };
const internshipAssessmentInitial: InternshipAssessmentState = {
  rating: "meets",
  recommend: "yes",
  outcome: "not-recorded",
  portfolio: true,
  notes: "",
};
function internshipAssessmentReducer(state: InternshipAssessmentState, action: InternshipAssessmentAction): InternshipAssessmentState {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
  }
}

export function InternshipAssessmentDialog({ open, onOpenChange, member }: { open: boolean; onOpenChange: (o: boolean) => void; member: Member }) {
  const ws = useWorkspace();
  const [state, dispatch] = useReducer(internshipAssessmentReducer, internshipAssessmentInitial);
  const { rating, recommend, outcome, portfolio, notes } = state;
  const setRating = (value: string) => dispatch({ type: "patch", patch: { rating: value } });
  const setRecommend = (value: string) => dispatch({ type: "patch", patch: { recommend: value } });
  const setOutcome = (value: string) => dispatch({ type: "patch", patch: { outcome: value } });
  const setPortfolio = (value: boolean) => dispatch({ type: "patch", patch: { portfolio: value } });
  const setNotes = (value: string) => dispatch({ type: "patch", patch: { notes: value } });
  const canOutcome = ws.can("outcome.record");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Internship completion — {member.name}</DialogTitle><DialogDescription>Final report, performance review and outcome. Saved as a draft until submitted.</DialogDescription></DialogHeader>
        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          <div className="rounded-md border p-3 text-sm"><p className="text-xs text-muted-foreground">Final report</p><p className="font-medium">{ws.reports.some((r) => r.authorId === member.id && r.periodLabel === "Final") ? "Submitted" : "Not yet submitted by intern"}</p></div>
          <div className="space-y-1.5"><Label>Overall performance</Label><Select value={rating} onValueChange={setRating}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="exceeds">Exceeded objectives</SelectItem><SelectItem value="meets">Met objectives</SelectItem><SelectItem value="partial">Partially met objectives</SelectItem><SelectItem value="not-met">Did not meet objectives</SelectItem></SelectContent></Select></div>
          <div className="space-y-1.5"><Label htmlFor="as-notes">Review summary</Label><Textarea id="as-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Evidence from tasks, reports and feedback" /></div>
          <div className="space-y-1.5"><Label>Recommendation</Label><Select value={recommend} onValueChange={setRecommend}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="yes">Would recommend</SelectItem><SelectItem value="conditional">Recommend with notes</SelectItem><SelectItem value="no">Would not recommend</SelectItem></SelectContent></Select></div>
          <div className="space-y-1.5">
            <Label>Engagement outcome</Label>
            <Select value={outcome} onValueChange={setOutcome} disabled={!canOutcome}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="not-recorded">Not yet recorded</SelectItem><SelectItem value="converted">Converted to employment</SelectItem><SelectItem value="extended">Internship extended</SelectItem><SelectItem value="completed">Completed — no conversion</SelectItem></SelectContent></Select>
            {!canOutcome && <p className="text-xs text-muted-foreground">Only the employer can record the employment outcome.</p>}
          </div>
          <label className="flex items-center justify-between text-sm"><span><span className="font-medium">Approve portfolio evidence</span><span className="block text-xs text-muted-foreground">Allow selected work to appear on the intern's Internflare profile</span></span><Switch checked={portfolio} onCheckedChange={setPortfolio} /></label>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => { onOpenChange(false); toast("Draft saved"); }}>Save draft</Button><Button onClick={() => { onOpenChange(false); toast.success("Completion assessment submitted", { description: `Completion date recorded: ${fmtDate(new Date().toISOString())}` }); }}>Submit assessment</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MemberMiniRow({ id }: { id: string }) {
  return <MemberName id={id} sub={memberById(id)?.title} />;
}
