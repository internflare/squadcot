import { useReducer } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { GaugeIcon, HandshakeIcon, MailIcon, MapPinIcon, ShieldCheckIcon, UserMinusIcon, ClockIcon, LockIcon, CheckCircle2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MemberName, PermissionDenied, ProgressBar, RoleBadge, SectionCard, StateBadge, UserAvatar } from "@/polymet/components/shared";
import { TaskTable } from "@/polymet/components/task-views";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { ROLE_LABEL } from "@/polymet/lib/permissions";
import { fmtDate, fromNow } from "@/polymet/lib/dates";
import { memberById, teamById } from "@/polymet/data/workspace-data";
import { projectById } from "@/polymet/data/projects-data";
import type { Role } from "@/polymet/lib/types";

interface MemberProfileState {
  offboardOpen: boolean;
  recipient: string;
  opts: { reassign: boolean; handover: boolean; keep: boolean; revokeOnDate: boolean };
  offboarded: boolean;
}
type MemberProfileAction =
  | { type: "patch"; patch: Partial<MemberProfileState> }
  | { type: "toggleOpt"; key: keyof MemberProfileState["opts"]; value: boolean };
const memberProfileInitial: MemberProfileState = {
  offboardOpen: false,
  recipient: "m-lena",
  opts: { reassign: true, handover: true, keep: true, revokeOnDate: true },
  offboarded: false,
};
function memberProfileReducer(state: MemberProfileState, action: MemberProfileAction): MemberProfileState {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
    case "toggleOpt": return { ...state, opts: { ...state.opts, [action.key]: action.value } };
  }
}

export function MemberProfilePage() {
  const { memberId = "m-tobi" } = useParams();
  const ws = useWorkspace();
  const m = ws.visibleMembers.find((x) => x.id === memberId);
  const [state, dispatch] = useReducer(memberProfileReducer, memberProfileInitial);
  const { offboardOpen, recipient, opts, offboarded } = state;
  const setOffboardOpen = (value: boolean) => dispatch({ type: "patch", patch: { offboardOpen: value } });
  const setRecipient = (value: string) => dispatch({ type: "patch", patch: { recipient: value } });
  const setOpts = (key: keyof MemberProfileState["opts"], value: boolean) => dispatch({ type: "toggleOpt", key, value });
  const setOffboarded = (value: boolean) => dispatch({ type: "patch", patch: { offboarded: value } });

  if (!m) return <PermissionDenied title="Profile not available" description="You can only view people you're authorised to work with." />;

  const self = m.id === ws.meId;
  const privileged = ws.can("members.manage") || self || (ws.can("members.viewAll") && ws.role !== "employee");
  const tasks = ws.visibleTasks.filter((t) => t.assigneeId === m.id && !t.archived);
  const open = tasks.filter((t) => t.status !== "completed");
  const activity = ws.visibleTasks.flatMap((t) => t.activity.filter((a) => a.actorId === m.id).map((a) => ({ ...a, t }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 10);
  const canPerf = ws.can("performance.viewAll") || self || (ws.can("performance.viewAssigned") && ws.assignedInternIds.includes(m.id));

  const confirmOffboard = () => {
    if (opts.reassign) open.forEach((t) => actions.updateTask(t.id, () => ({ assigneeId: recipient }), `reassigned to ${memberById(recipient)?.name} during offboarding`));
    actions.pushNotification({ kind: "membership", title: `${m.name} offboarding started`, body: `${open.length} tasks reassigned · history retained`, href: `/app/people/${m.id}` });
    setOffboarded(true);
    setOffboardOpen(false);
    toast.success("Offboarding scheduled", { description: "Access will be revoked on the last day. All company records are retained." });
  };

  return (
    <div className="space-y-4">
      {m.status === "removed" && <div className="flex items-center gap-2 rounded-lg border bg-muted/50 px-4 py-2.5 text-sm"><LockIcon className="h-4 w-4" />This person no longer has access. Their completed work, decisions, reports and deliverables are retained.</div>}
      <Card className="shadow-xs">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <UserAvatar memberId={m.id} size="xl" showStatus />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-semibold">{m.name}</h1><RoleBadge role={m.role} /><StateBadge state={offboarded ? "offboarding" : m.status} /></div>
            <p className="text-sm text-muted-foreground">{m.title} · {teamById(m.teamId)?.name}{m.organisation && ` · ${m.organisation}`}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><MapPinIcon className="h-3 w-3" />{m.location} · {m.timezone}</span>
              {privileged && <span className="flex items-center gap-1"><MailIcon className="h-3 w-3" />{m.email}</span>}
              <span className="flex items-center gap-1"><ClockIcon className="h-3 w-3" />{m.status === "pending" ? `Starts ${fmtDate(m.joinedAt)}` : `Joined ${fmtDate(m.joinedAt)}`}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!self && m.status === "active" && <Button variant="outline" asChild><Link to="/app/inbox?compose=1"><MailIcon className="h-4 w-4" />Message</Link></Button>}
            {canPerf && m.role !== "owner" && <Button variant="outline" asChild><Link to={`/app/performance/${m.id}`}><GaugeIcon className="h-4 w-4" />Performance</Link></Button>}
            {ws.can("members.manage") && m.status === "active" && !self && !offboarded && <Button variant="outline" className="text-destructive" onClick={() => setOffboardOpen(true)}><UserMinusIcon className="h-4 w-4" />Offboard</Button>}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="work">
        <TabsList className="h-9 max-w-full justify-start overflow-x-auto"><TabsTrigger value="work">Assigned work</TabsTrigger><TabsTrigger value="activity">Activity</TabsTrigger>{(ws.can("members.manage") || ws.can("members.invite")) && <TabsTrigger value="access">Access & roles</TabsTrigger>}</TabsList>
        <TabsContent value="work" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
            <SectionCard title="Projects">
              {m.projectIds.length === 0 ? <p className="text-sm text-muted-foreground">Not on any projects yet.</p> : <ul className="space-y-2">{m.projectIds.map((p) => projectById(p)).filter((p) => p && ws.visibleProjects.some((v) => v.id === p.id)).map((p) => <li key={p!.id}><Link to={`/app/projects/${p!.id}`} className="text-sm hover:text-primary">{p!.name}</Link></li>)}</ul>}
            </SectionCard>
            <SectionCard title="Reporting lines">
              <dl className="space-y-2 text-sm">
                <div><dt className="text-xs text-muted-foreground">Manager</dt><dd>{m.managerId ? <MemberName id={m.managerId} /> : "—"}</dd></div>
                {m.supervisorId && <div><dt className="text-xs text-muted-foreground">External supervisor</dt><dd><MemberName id={m.supervisorId} sub={memberById(m.supervisorId)?.organisation} /></dd></div>}
              </dl>
            </SectionCard>
            {m.onboardingProgress !== undefined && (
              <SectionCard title="Onboarding">
                <div className="flex items-center gap-2"><ProgressBar value={m.onboardingProgress} tone="purple" /><span className="text-xs tabular-nums">{m.onboardingProgress}%</span></div>
                <p className="mt-2 text-xs text-muted-foreground">{m.status === "pending" ? "Awaiting workspace access provisioning." : m.onboardingProgress === 100 ? "Onboarding complete." : "Checklist in progress."}</p>
              </SectionCard>
            )}
          </div>
          <TaskTable tasks={tasks} emptyLabel="No visible tasks assigned" />
        </TabsContent>
        <TabsContent value="activity" className="mt-4">
          <SectionCard title="Recent activity" contentClassName="p-0">
            {activity.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No activity you can view.</p> : <ul className="divide-y">{activity.map((a) => <li key={`${a.t.id}${a.id}`} className="px-4 py-2.5 text-sm"><span className="text-muted-foreground">{a.action} ·</span> <Link to={`/app/tasks/${a.t.id}`} className="font-medium hover:text-primary">{a.t.key}</Link><p className="text-xs text-muted-foreground">{fromNow(a.at)}</p></li>)}</ul>}
          </SectionCard>
        </TabsContent>
        <TabsContent value="access" className="mt-4 space-y-4">
          <SectionCard title="Workspace role">
            <div className="flex flex-wrap items-center gap-3">
              <Select
                value={m.role}
                disabled={!ws.can("members.manage") || self}
                onValueChange={async (v) => {
                  if (await actions.updateMember(m.id, { role: v as Role })) {
                    toast.success(`Role changed to ${ROLE_LABEL[v as Role]}`, { description: "Permissions update immediately." });
                  }
                }}
              >
                <SelectTrigger className="w-full sm:w-64" aria-label="Role"><SelectValue /></SelectTrigger>
                <SelectContent>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent>
              </Select>
              {!ws.can("members.manage") && <p className="text-xs text-muted-foreground">Only admins can change roles.</p>}
            </div>
          </SectionCard>
          <SectionCard title="Team" description="Add this member to a team so they can be assigned team projects and tasks.">
            <Select
              value={m.teamId || "none"}
              disabled={!ws.can("members.manage") || self}
              onValueChange={async (v) => {
                if (await actions.updateMember(m.id, { teamId: v === "none" ? null : v })) {
                  toast.success(v === "none" ? `${m.name} is no longer on a team` : `${m.name} added to ${teamById(v)?.name ?? "team"}`);
                }
              }}
            >
              <SelectTrigger className="w-full sm:w-64" aria-label="Team"><SelectValue placeholder="No team" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No team</SelectItem>
                {ws.teams.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </SectionCard>
          <SectionCard title="Project membership">
            <ul className="space-y-2">{ws.visibleProjects.filter((p) => p.status !== "archived").map((p) => <li key={p.id}><label className="flex items-center gap-2.5 text-sm"><Checkbox defaultChecked={p.memberIds.includes(m.id)} disabled={!ws.can("projects.manage")} onCheckedChange={async (v) => {
              const next = v ? [...new Set([...p.memberIds, m.id])] : p.memberIds.filter((id) => id !== m.id);
              if (await actions.updateProject(p.id, { memberIds: next })) {
                toast.success(v ? `Added to ${p.name}` : `Removed from ${p.name}`, { description: v ? undefined : "Past contributions remain in project history." });
              }
            }} />{p.name}</label></li>)}</ul>
          </SectionCard>
        </TabsContent>
      </Tabs>

      <Dialog open={offboardOpen} onOpenChange={setOffboardOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Offboard {m.name}</DialogTitle><DialogDescription>Access ends according to policy. Company-owned work is never deleted.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Recipient for outstanding work ({open.length} open tasks)</Label>
              <Select value={recipient} onValueChange={setRecipient}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ws.visibleMembers.filter((x) => x.status === "active" && x.id !== m.id && x.role !== "supervisor").map((x) => <SelectItem key={x.id} value={x.id}>{x.name}</SelectItem>)}</SelectContent></Select>
            </div>
            {([
              ["reassign", "Reassign outstanding tasks to recipient"],
              ["handover", "Start a handover record in the Handover centre"],
              ["revokeOnDate", "Revoke access on last working day"],
              ["keep", "Retain completed work, decisions, reports and deliverables (required)"],
            ] as const).map(([k, l]) => (
              <label key={k} className="flex items-center gap-2.5 text-sm"><Checkbox checked={opts[k]} disabled={k === "keep"} onCheckedChange={(v) => setOpts(k, v === true)} />{l}</label>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOffboardOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmOffboard}>Confirm offboarding</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {offboarded && (
        <div className="flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200 sm:flex-row sm:items-center">
          <CheckCircle2Icon className="h-5 w-5 shrink-0" />
          <p className="flex-1">Offboarding scheduled. Outstanding tasks moved to {memberById(recipient)?.name}.</p>
          <Button size="sm" variant="outline" className="bg-background" asChild><Link to="/app/handover"><HandshakeIcon className="h-3.5 w-3.5" />Open handover centre</Link></Button>
          <Button size="sm" variant="outline" className="bg-background" asChild><Link to="/app/settings/security"><ShieldCheckIcon className="h-3.5 w-3.5" />Access policy</Link></Button>
        </div>
      )}
    </div>
  );
}
