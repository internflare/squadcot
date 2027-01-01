import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { DatabaseIcon, PlusIcon, SettingsIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MemberName, PageHeader, PermissionDenied, ProgressBar, RoleBadge, SectionCard, StateBadge, UserAvatar } from "@/polymet/components/shared";
import { KpiValue, MemberPerformanceView } from "@/polymet/components/member-performance";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtDate, fmtShort } from "@/polymet/lib/dates";
import { feedback, goals, kpiResults, kpis } from "@/polymet/data/people-data";
import { memberById } from "@/polymet/data/workspace-data";
import { ROLE_SHORT } from "@/polymet/lib/permissions";

export function PerformancePage() {
  const { memberId } = useParams();
  const ws = useWorkspace();
  const [kpiOpen, setKpiOpen] = useState(false);

  if (ws.role === "collaborator") return <PermissionDenied description="Performance records aren't available for collaborator accounts." />;

  const scopeIds = ws.can("performance.viewAll")
    ? ws.visibleMembers.filter((m) => m.status === "active" && ["employee", "intern"].includes(m.role)).map((m) => m.id)
    : ws.role === "supervisor" ? ws.assignedInternIds : [ws.meId];

  const targetId = memberId ?? (scopeIds.length === 1 ? scopeIds[0] : undefined);
  if (targetId) {
    if (!scopeIds.includes(targetId)) return <PermissionDenied title="You can't view this performance record" description="Performance records are visible to the member, their managers, admins and assigned supervisors." />;
    const m = memberById(targetId)!;
    return (
      <div>
        <PageHeader title={targetId === ws.meId ? "My performance" : "Individual performance"} description="Objectives, delivery evidence and feedback for the current period." actions={memberId && scopeIds.length > 1 ? <Button variant="outline" asChild><Link to="/app/performance">All people</Link></Button> : undefined} />
        <MemberPerformanceView key={m.id} member={m} />
      </div>
    );
  }

  const people = scopeIds.map((id) => memberById(id)!);
  const fbScope = feedback.filter((f) => scopeIds.includes(f.memberId) && (!f.private || ws.can("performance.privateNotes"))).sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div>
      <PageHeader title="Performance" description="Evidence-based measures from tasks, submissions, reports and feedback. Sorted alphabetically — SquadCot does not rank people." actions={ws.can("performance.configure") && <Button variant="outline" onClick={() => setKpiOpen(true)}><SettingsIcon className="h-4 w-4" />Configure KPIs</Button>} />
      <Tabs defaultValue="people">
        <TabsList className="mb-4 h-9 max-w-full justify-start overflow-x-auto"><TabsTrigger value="people">People</TabsTrigger><TabsTrigger value="kpis">KPI configuration</TabsTrigger><TabsTrigger value="goals">Goals & objectives</TabsTrigger><TabsTrigger value="history">Review history</TabsTrigger></TabsList>
        <TabsContent value="people">
          <div className="overflow-x-auto rounded-lg border bg-card">
            <Table>
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="min-w-[200px]">Member</TableHead>{kpis.slice(0, 4).map((k) => <TableHead key={k.id} className="min-w-[130px]">{k.name}<span className="block text-[10px] font-normal text-muted-foreground">{k.source}</span></TableHead>)}<TableHead>Goals</TableHead></TableRow></TableHeader>
              <TableBody>
                {[...people].sort((a, b) => a.name.localeCompare(b.name)).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell><Link to={`/app/performance/${m.id}`} className="flex items-center gap-2 hover:text-primary"><UserAvatar memberId={m.id} size="sm" /><span><span className="block text-sm font-medium">{m.name}</span><RoleBadge role={m.role} /></span></Link></TableCell>
                    {kpis.slice(0, 4).map((k) => { const r = kpiResults.find((x) => x.kpiId === k.id && x.memberId === m.id); return <TableCell key={k.id}>{r ? <KpiValue value={r.value} unit={k.unit} target={k.target} /> : <span className="text-xs text-muted-foreground">No data</span>}</TableCell>; })}
                    <TableCell className="text-xs">{goals.filter((g) => g.memberId === m.id).length} active</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">Period: last 30 days unless stated. “No data” means the measure isn't configured or has no records yet.</p>
        </TabsContent>
        <TabsContent value="kpis">
          <div className="grid gap-3 md:grid-cols-2">
            {kpis.map((k) => (
              <SectionCard key={k.id} title={k.name} description={k.description}>
                <div className="flex flex-wrap items-center gap-2 text-xs"><span className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5"><DatabaseIcon className="h-3 w-3" />{k.source}</span><span className="rounded border px-1.5 py-0.5">Target {k.unit === "%" ? `${k.target}%` : k.target}</span>{k.appliesTo.map((r) => <span key={r} className="rounded bg-secondary px-1.5 py-0.5 text-secondary-foreground">{ROLE_SHORT[r]}</span>)}</div>
              </SectionCard>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="goals">
          <SectionCard title="Goals & objectives" contentClassName="p-0">
            <ul className="divide-y">{goals.filter((g) => scopeIds.includes(g.memberId)).map((g) => <li key={g.id} className="grid items-center gap-2 px-4 py-3 sm:grid-cols-[1fr_1.4fr_160px_auto]"><MemberName id={g.memberId} /><span className="text-sm">{g.title}</span><div className="flex items-center gap-2"><ProgressBar value={g.progress} /><span className="text-xs tabular-nums">{g.progress}%</span></div><span className="flex items-center gap-2"><StateBadge state={g.status} /><span className="text-xs text-muted-foreground">{fmtShort(g.due)}</span></span></li>)}</ul>
          </SectionCard>
        </TabsContent>
        <TabsContent value="history">
          <SectionCard title="Feedback & reviews" contentClassName="p-0">
            <ul className="divide-y">{fbScope.map((f) => <li key={f.id} className="flex gap-3 px-4 py-3"><UserAvatar memberId={f.authorId} size="sm" /><div className="text-sm"><p className="text-xs"><span className="font-medium">{memberById(f.authorId)?.name}</span> → <Link to={`/app/performance/${f.memberId}`} className="font-medium hover:text-primary">{memberById(f.memberId)?.name}</Link> <span className="capitalize text-muted-foreground">· {f.type} · {fmtDate(f.at)}</span></p><p>{f.body}</p></div></li>)}</ul>
          </SectionCard>
        </TabsContent>
      </Tabs>

      <Dialog open={kpiOpen} onOpenChange={setKpiOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add KPI</DialogTitle><DialogDescription>Measures must come from a tracked source so results remain evidence-based.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="k-name">Name</Label><Input id="k-name" placeholder="e.g. Review turnaround time" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Data source</Label><Select defaultValue="tasks"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tasks">Tasks</SelectItem><SelectItem value="subs">Submissions & reviews</SelectItem><SelectItem value="reports">Reports</SelectItem><SelectItem value="ms">Milestones</SelectItem><SelectItem value="fb">Structured feedback</SelectItem></SelectContent></Select></div>
              <div className="space-y-1.5"><Label htmlFor="k-target">Target</Label><Input id="k-target" type="number" defaultValue={80} /></div>
            </div>
            <label className="flex items-center justify-between text-sm">Visible to the member<Switch defaultChecked /></label>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setKpiOpen(false)}>Cancel</Button><Button onClick={() => { setKpiOpen(false); toast.success("KPI added"); }}><PlusIcon className="h-4 w-4" />Add KPI</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
