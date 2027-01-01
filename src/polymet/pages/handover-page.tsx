import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRightIcon, CheckCircle2Icon, FileTextIcon, FlagIcon, HandshakeIcon, InfoIcon, MessageSquareIcon, PlusIcon, ScaleIcon, AlertTriangleIcon, ShieldQuestionIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, MemberName, PageHeader, PermissionDenied, ProgressBar, SectionCard, StateBadge, TaskStatusBadge, UserAvatar } from "@/polymet/components/shared";
import { DueText } from "@/polymet/components/task-views";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtDate } from "@/polymet/lib/dates";
import { memberById } from "@/polymet/data/workspace-data";
import { decisions, milestones, projectById } from "@/polymet/data/projects-data";
import { docs } from "@/polymet/data/knowledge-data";
import { conversations } from "@/polymet/data/messages-data";
import type { Handover } from "@/polymet/lib/types";
import { DatePicker } from "@/polymet/components/date-picker";

const REASON: Record<Handover["reason"], string> = { "internship-complete": "Internship completion", leaving: "Leaving company", "role-change": "Role change" };

export function HandoverPage() {
  const { handoverId } = useParams();
  const ws = useWorkspace();
  const [newOpen, setNewOpen] = useState(false);
 const [deadline, setDeadline] = useState("");
  if (!ws.can("handover.view")) return <PermissionDenied />;
  const visible = ws.handovers.filter((h) => ws.can("handover.manage") || [h.memberId, h.recipientId, h.ownerId].includes(ws.meId));
  if (handoverId) {
    const h = visible.find((x) => x.id === handoverId);
    return h ? <HandoverRecord h={h} /> : <PermissionDenied title="Handover not available" description="Only the owner, departing member, recipient and managers can view this handover." />;
  }
  return (
    <div>
      <PageHeader title="Handover centre" description="Keep knowledge moving when interns finish, people leave or roles change. Source records are always preserved." actions={ws.can("handover.manage") && <Button onClick={() => setNewOpen(true)}><PlusIcon className="h-4 w-4" />Start handover</Button>} />
      {visible.length === 0 ? <EmptyState icon={HandshakeIcon} title="No handovers involving you" /> : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="min-w-[180px]">Transitioning member</TableHead><TableHead className="min-w-[160px]">Recipient</TableHead><TableHead>Reason</TableHead><TableHead>Projects</TableHead><TableHead>Owner</TableHead><TableHead className="min-w-[120px]">Checklist</TableHead><TableHead>Deadline</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {visible.map((h) => {
                const done = h.checklist.filter((c) => c.done).length;
                return (
                  <TableRow key={h.id}>
                    <TableCell><Link to={`/app/handover/${h.id}`} className="hover:text-primary"><MemberName id={h.memberId} sub={memberById(h.memberId)?.title} /></Link></TableCell>
                    <TableCell><MemberName id={h.recipientId} /></TableCell>
                    <TableCell className="text-sm">{REASON[h.reason]}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{h.projectIds.map((p) => projectById(p)?.name).join(", ")}</TableCell>
                    <TableCell><MemberName id={h.ownerId} withAvatar={false} /></TableCell>
                    <TableCell><div className="flex items-center gap-2"><ProgressBar value={(done / h.checklist.length) * 100} tone="purple" /><span className="text-xs tabular-nums">{done}/{h.checklist.length}</span></div></TableCell>
                    <TableCell>{h.status === "acknowledged" ? <span className="text-xs text-muted-foreground">{fmtDate(h.deadline)}</span> : <DueText iso={h.deadline} />}</TableCell>
                    <TableCell><StateBadge state={h.status} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Start a handover</DialogTitle><DialogDescription>We'll assemble a draft from the member's authorised project records.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label>Transitioning member</Label><Select defaultValue="m-mei"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ws.visibleMembers.filter((m) => m.status === "active" && m.role !== "supervisor").map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1.5"><Label>Recipient</Label><Select defaultValue="m-sofia"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ws.visibleMembers.filter((m) => m.status === "active" && m.role !== "supervisor").map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Reason</Label><Select defaultValue="internship-complete"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(REASON).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1.5"><Label htmlFor="ho-deadline">Deadline</Label><DatePicker id="ho-deadline" value={deadline} onChange={setDeadline} fromDate={new Date()} placeholder="Pick a deadline" /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button><Button onClick={() => { setNewOpen(false); actions.pushNotification({ kind: "handover", title: "Handover started", body: "Recipient and departing member notified", href: "/app/handover" }); toast.success("Handover draft created"); }}>Create draft</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function HandoverRecord({ h }: { h: Handover }) {
  const ws = useWorkspace();
  const [summary, setSummary] = useState(h.summary);
  const [steps, setSteps] = useState(h.nextSteps.join("\n"));
  const canEdit = ws.can("handover.manage") || h.memberId === ws.meId;
  const pIds = new Set(h.projectIds);
  const memberTasks = ws.tasks.filter((t) => t.assigneeId === h.memberId && pIds.has(t.projectId));
  const completed = memberTasks.filter((t) => t.status === "completed");
  const outstanding = memberTasks.filter((t) => t.status !== "completed" && !t.archived);
  const upcoming = milestones.filter((m) => pIds.has(m.projectId) && m.status !== "completed");
  const keyDecisions = decisions.filter((d) => pIds.has(d.projectId));
  const keyDocs = docs.filter((d) => d.ownerId === h.memberId || (d.projectId && pIds.has(d.projectId)));
  const blockers = h.projectIds.flatMap((p) => projectById(p)?.blockers ?? []);
  const pendingApprovals = ws.tasks.filter((t) => pIds.has(t.projectId) && (t.approval === "pending" || t.status === "in-review") && (t.assigneeId === h.memberId || t.reviewerId === h.memberId));
  const convRefs = conversations.filter((c) => c.memberIds.includes(h.memberId) && (!c.projectId || pIds.has(c.projectId)) && c.type !== "direct");

  const draftFromRecords = () => {
    setSummary(`${memberById(h.memberId)?.name} contributed to ${h.projectIds.map((p) => projectById(p)?.name).join(" and ")}. Completed: ${completed.map((t) => t.key).join(", ") || "none recorded"}. Outstanding: ${outstanding.map((t) => `${t.key} (${t.status})`).join(", ") || "none"}. Upcoming milestones: ${upcoming.slice(0, 3).map((m) => m.title).join(", ")}. Known blockers: ${blockers.join("; ") || "none"}.`);
    toast.success("Draft assembled from project records", { description: "Review and edit before sending." });
  };
  const toggle = (id: string) => actions.updateHandover(h.id, (x) => ({ checklist: x.checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c)) }));
  const done = h.checklist.filter((c) => c.done).length;

  const List = ({ items, empty }: { items: ReactNode[]; empty: string }) => items.length ? <ul className="space-y-2">{items}</ul> : <p className="text-sm text-muted-foreground">{empty}</p>;

  return (
    <div>
      <PageHeader
        eyebrow={<Link to="/app/handover" className="hover:text-foreground">Handover centre</Link>}
        title={`Handover: ${memberById(h.memberId)?.name}`}
        description={<span className="flex flex-wrap items-center gap-2">{REASON[h.reason]} <ArrowRightIcon className="h-3 w-3" /> recipient <MemberName id={h.recipientId} /> · due {fmtDate(h.deadline)} <StateBadge state={h.status} /></span>}
        actions={<>
          {canEdit && h.status !== "acknowledged" && h.status !== "awaiting-acknowledgement" && <Button variant="outline" onClick={() => { actions.updateHandover(h.id, (x) => ({ summary, nextSteps: steps.split("\n").filter(Boolean), status: "awaiting-acknowledgement", history: [...x.history, { at: new Date().toISOString(), actorId: ws.meId, action: "sent for acknowledgement" }] })); toast.success("Sent to recipient for acknowledgement"); }}>Send for acknowledgement</Button>}
          {h.recipientId === ws.meId && h.status === "awaiting-acknowledgement" && <Button onClick={() => { actions.updateHandover(h.id, (x) => ({ status: "acknowledged", history: [...x.history, { at: new Date().toISOString(), actorId: ws.meId, action: "acknowledged the handover" }] })); toast.success("Handover acknowledged"); }}><CheckCircle2Icon className="h-4 w-4" />Acknowledge handover</Button>}
        </>}
      />
      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="space-y-4 lg:col-span-2">
          <SectionCard title="Handover summary" action={canEdit && <Button variant="outline" size="sm" onClick={draftFromRecords}>Draft from records</Button>}>
            <p className="mb-2 flex items-start gap-1.5 rounded-md bg-muted/50 p-2 text-xs text-muted-foreground"><InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />AI summarisation isn't connected for this workspace. “Draft from records” assembles an editable summary from authorised tasks, milestones and decisions — please review it.</p>
            <Textarea rows={5} value={summary} onChange={(e) => setSummary(e.target.value)} readOnly={!canEdit} placeholder="Summarise current state, context and anything the recipient must know." aria-label="Handover summary" />
            <Label htmlFor="ho-steps" className="mt-4 block">Recommended next steps (one per line)</Label>
            <Textarea id="ho-steps" rows={3} className="mt-1.5" value={steps} onChange={(e) => setSteps(e.target.value)} readOnly={!canEdit} />
          </SectionCard>
          <SectionCard title={`Outstanding tasks (${outstanding.length})`}>
            <List empty="No outstanding tasks." items={outstanding.map((t) => <li key={t.id} className="flex flex-wrap items-center gap-2"><Link to={`/app/tasks/${t.id}`} className="min-w-0 flex-1 truncate text-sm hover:text-primary">{t.key} · {t.title}</Link><TaskStatusBadge status={t.status} /><DueText iso={t.due} />{ws.can("tasks.assignOthers") && <Button size="sm" variant="outline" className="h-7" onClick={() => { actions.updateTask(t.id, () => ({ assigneeId: h.recipientId }), `reassigned to ${memberById(h.recipientId)?.name} via handover`); toast.success(`${t.key} reassigned`); }}>Reassign to recipient</Button>}</li>)} />
          </SectionCard>
          <SectionCard title={`Completed work (${completed.length})`}>
            <List empty="No completed tasks in these projects." items={completed.map((t) => <li key={t.id}><Link to={`/app/tasks/${t.id}`} className="flex items-center gap-2 text-sm hover:text-primary"><CheckCircle2Icon className="h-4 w-4 text-emerald-600" />{t.key} · {t.title}</Link></li>)} />
          </SectionCard>
          <div className="grid gap-4 md:grid-cols-2">
            <SectionCard title="Project status">
              <ul className="space-y-3">{h.projectIds.map((p) => { const pr = projectById(p)!; return <li key={p}><Link to={`/app/projects/${p}`} className="text-sm font-medium hover:text-primary">{pr.name}</Link><div className="mt-1 flex items-center gap-2"><ProgressBar value={pr.progress} /><span className="text-xs tabular-nums">{pr.progress}%</span></div></li>; })}</ul>
            </SectionCard>
            <SectionCard title="Upcoming milestones"><List empty="None" items={upcoming.map((m) => <li key={m.id} className="flex items-center gap-2 text-sm"><FlagIcon className="h-3.5 w-3.5 text-brand-purple" /><span className="flex-1 truncate">{m.title}</span><DueText iso={m.due} /></li>)} /></SectionCard>
            <SectionCard title="Key decisions"><List empty="None" items={keyDecisions.map((d) => <li key={d.id} className="flex gap-2 text-sm"><ScaleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-purple" />{d.title}</li>)} /></SectionCard>
            <SectionCard title="Documents & links"><List empty="None" items={keyDocs.map((d) => <li key={d.id}><Link to={`/app/knowledge/documents?doc=${d.id}`} className="flex items-center gap-2 text-sm hover:text-primary"><FileTextIcon className="h-3.5 w-3.5" /><span className="flex-1 truncate">{d.title}</span><StateBadge state={d.status} /></Link></li>)} /></SectionCard>
            <SectionCard title="Known blockers"><List empty="None reported" items={blockers.map((b) => <li key={b} className="flex gap-2 text-sm"><AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />{b}</li>)} /></SectionCard>
            <SectionCard title="Pending approvals & reviews"><List empty="None" items={pendingApprovals.map((t) => <li key={t.id}><Link to={`/app/tasks/${t.id}`} className="flex items-center gap-2 text-sm hover:text-primary"><ShieldQuestionIcon className="h-3.5 w-3.5" />{t.key} · {t.title}</Link></li>)} /></SectionCard>
          </div>
          <SectionCard title="Relevant conversations">
            <div className="flex flex-wrap gap-2">{convRefs.map((c) => <Link key={c.id} to={`/app/inbox?c=${c.id}`} className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs hover:border-primary/40"><MessageSquareIcon className="h-3 w-3" />#{c.name}</Link>)}</div>
          </SectionCard>
        </div>
        <div className="space-y-4">
          <SectionCard title="Ownership transfer checklist" description={`${done} of ${h.checklist.length} complete`}>
            <ProgressBar value={(done / h.checklist.length) * 100} tone="purple" className="mb-3" />
            <ul className="space-y-2.5">{h.checklist.map((c) => <li key={c.id}><label className="flex items-start gap-2.5 text-sm"><Checkbox checked={c.done} disabled={!canEdit} onCheckedChange={() => toggle(c.id)} className="mt-0.5" /><span className={c.done ? "text-muted-foreground line-through" : ""}>{c.label}</span></label></li>)}</ul>
          </SectionCard>
          <SectionCard title="People">
            <dl className="space-y-3 text-sm">
              <div><dt className="text-xs text-muted-foreground">Transitioning</dt><dd><MemberName id={h.memberId} sub={memberById(h.memberId)?.title} /></dd></div>
              <div><dt className="text-xs text-muted-foreground">Recipient</dt><dd><MemberName id={h.recipientId} sub={memberById(h.recipientId)?.title} /></dd></div>
              <div><dt className="text-xs text-muted-foreground">Handover owner</dt><dd><MemberName id={h.ownerId} /></dd></div>
            </dl>
          </SectionCard>
          <SectionCard title="History">
            <ol className="space-y-2.5 border-l pl-4">{[...h.history].reverse().map((e, i) => <li key={i} className="text-sm"><span className="flex items-center gap-1.5"><UserAvatar memberId={e.actorId} size="xs" /><span className="font-medium">{memberById(e.actorId)?.name}</span></span><span className="text-muted-foreground">{e.action}</span><p className="text-xs text-muted-foreground">{fmtDate(e.at, "d MMM, HH:mm")}</p></li>)}</ol>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
