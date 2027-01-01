import { Fragment, useReducer, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArchiveIcon, CheckIcon, GripVerticalIcon, KeyRoundIcon, MailIcon, MinusIcon, PlugIcon, PlusIcon, RotateCcwIcon, ShieldAlertIcon, UserPlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MemberName, PendingFeature, ProgressBar, RoleBadge, SectionCard, StateBadge, TASK_STATUS, TASK_STATUS_ORDER, ProjectStatusBadge } from "@/polymet/components/shared";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { can, PERMISSION_GROUPS, ROLE_LABEL, ROLE_SHORT } from "@/polymet/lib/permissions";
import { fmtDate, fromNow } from "@/polymet/lib/dates";
import { invitations as seedInv, members, teamById, teams } from "@/polymet/data/workspace-data";
import { projects } from "@/polymet/data/projects-data";
import type { Invitation, Member, Role } from "@/polymet/lib/types";

const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <div className="flex flex-col gap-2 border-b py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
    <div><p className="text-sm font-medium">{label}</p>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>
    <div className="shrink-0">{children}</div>
  </div>
);
const saved = () => toast.success("Settings saved");

export function ProfileSection() {
  const { workspace } = useWorkspace();
  return (
    <SectionCard title="Company profile" description="Shown to members and synced with your Internflare company profile.">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="cp-name">Company name</Label><Input id="cp-name" defaultValue={workspace.company} /></div>
        <div className="space-y-1.5"><Label htmlFor="cp-ws">Workspace name</Label><Input id="cp-ws" defaultValue={workspace.name} /></div>
        <div className="space-y-1.5"><Label>Industry</Label><Select defaultValue="software"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="software">Software & SaaS</SelectItem><SelectItem value="health">Healthcare</SelectItem></SelectContent></Select></div>
        <div className="space-y-1.5"><Label>Default time zone</Label><Select defaultValue="utc1"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="utc0">GMT (UTC+0)</SelectItem><SelectItem value="utc1">WAT / BST (UTC+1)</SelectItem><SelectItem value="utc2">CEST (UTC+2)</SelectItem></SelectContent></Select></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="cp-about">About</Label><Textarea id="cp-about" rows={3} defaultValue="" placeholder="Tell members what your company does" /></div>
      </div>
      <div className="mt-4 flex justify-end"><Button onClick={saved}>Save changes</Button></div>
    </SectionCard>
  );
}

interface MembersState {
  open: boolean;
  email: string;
  role: Role;
  team: string;
}
type MembersAction =
  | { type: "patch"; patch: Partial<MembersState> }
  | { type: "setOpen"; value: boolean }
  | { type: "sent" };
const membersReducer = (state: MembersState, action: MembersAction): MembersState => {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
    case "setOpen": return { ...state, open: action.value };
    case "sent": return { ...state, open: false, email: "" };
  }
};

export function MembersSection() {
  const ws = useWorkspace();
  const [params] = useSearchParams();
  const inv = ws.invitations.length ? ws.invitations : seedInv;
  const [state, dispatch] = useReducer(membersReducer, undefined, () => ({
    open: params.get("invite") === "1",
    email: "",
    role: "employee" as Role,
    team: ws.teams[0]?.id ?? "",
  }));
  const { open, email, role, team } = state;
  const setOpen = (value: boolean) => dispatch({ type: "setOpen", value });
  const setEmail = (value: string) => dispatch({ type: "patch", patch: { email: value } });
  const setRole = (value: Role) => dispatch({ type: "patch", patch: { role: value } });
  const setTeam = (value: string) => dispatch({ type: "patch", patch: { team: value } });
  const send = () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast.error("Enter a valid email address");
    actions.inviteMember({ email: email.trim().toLowerCase(), role, teamId: team || undefined });
    dispatch({ type: "sent" });
    toast.success("Invitation sent", { description: "Access starts once they sign in with this email." });
  };
  // Hires provisioned from Internflare wait as pending seats; this sends them workspace access.
  const invitePending = (member: Member) => {
    if (!/^\S+@\S+\.\S+$/.test(member.email)) return toast.error("This member has no valid email address");
    actions.inviteMember({
      email: member.email.trim().toLowerCase(),
      role: member.role === "owner" ? "manager" : member.role,
      teamId: member.teamId || undefined,
    });
    toast.success("Invitation sent", { description: "Access starts once they sign in with this email." });
  };
  const setStatus = (id: string, status: Invitation["status"]) => {
    if (status === "revoked") actions.revokeInvitation(id);
    else toast.info("Re-send from the invitation email", { description: "The original invitation stays valid until it expires." });
  };
  return (
    <div className="space-y-4">
      <SectionCard title="Invitations" description="Pending invitations don't grant access until accepted." action={ws.can("members.invite") && <Button size="sm" onClick={() => setOpen(true)}><UserPlusIcon className="h-3.5 w-3.5" />Invite</Button>} contentClassName="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Team</TableHead><TableHead>Sent</TableHead><TableHead>Status</TableHead><TableHead className="w-40"><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {inv.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="text-sm">{i.email}</TableCell><TableCell><RoleBadge role={i.role} /></TableCell><TableCell className="text-sm">{teamById(i.teamId)?.name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{fromNow(i.sentAt)}{i.status === "pending" && ` · expires ${fmtDate(i.expiresAt, "d MMM")}`}</TableCell>
                  <TableCell><StateBadge state={i.status} /></TableCell>
                  <TableCell className="text-right">
                    {i.status === "pending" && <><Button variant="ghost" size="sm" onClick={() => toast.success("Reminder sent")}><MailIcon className="h-3.5 w-3.5" />Resend</Button><Button variant="ghost" size="sm" className="text-destructive" onClick={() => { setStatus(i.id, "revoked"); toast("Invitation revoked"); }}>Revoke</Button></>}
                    {(i.status === "expired" || i.status === "revoked") && <Button variant="ghost" size="sm" onClick={() => { setStatus(i.id, "pending"); toast.success("Invitation re-sent"); }}><RotateCcwIcon className="h-3.5 w-3.5" />Re-invite</Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
      <SectionCard title="Members" contentClassName="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="min-w-[200px]">Member</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead className="w-28"><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell><Link to={`/app/people/${m.id}`} className="hover:text-primary"><MemberName id={m.id} sub={m.email} /></Link></TableCell>
                  <TableCell>{ws.role === "owner" && m.role !== "owner" && m.id !== ws.meId && m.status !== "removed" ? (
                    <Select value={m.role} onValueChange={(v) => { actions.updateMember(m.id, { role: v as Role }); toast.success(`${m.name} is now ${ROLE_LABEL[v as Role]}`); }}><SelectTrigger className="h-8 w-48" aria-label={`Role for ${m.name}`}><SelectValue /></SelectTrigger><SelectContent>{(Object.keys(ROLE_LABEL) as Role[]).filter((r) => r !== "owner").map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent></Select>
                  ) : <RoleBadge role={m.role} />}</TableCell>
                  <TableCell><StateBadge state={m.status} /></TableCell>
                  <TableCell>
                    {ws.can("members.invite") && m.status === "pending" && m.id !== ws.meId && (
                      <Button variant="ghost" size="sm" onClick={() => invitePending(m)}><MailIcon className="h-3.5 w-3.5" />Send invite</Button>
                    )}
                    {ws.can("members.manage") && m.status === "active" && m.id !== ws.meId && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild><Button variant="ghost" size="sm" className="text-destructive">Remove</Button></AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader><AlertDialogTitle>Remove {m.name} from the workspace?</AlertDialogTitle><AlertDialogDescription>Access is revoked immediately. Company-owned tasks, reports, decisions, messages and deliverables are retained. Use “Offboard” on their profile to reassign work and start a handover first.</AlertDialogDescription></AlertDialogHeader>
                          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction asChild><Link to={`/app/people/${m.id}`}>Go to offboarding</Link></AlertDialogAction></AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Invite a member</DialogTitle><DialogDescription>New hires from Internflare appear as pending members once they accept an offer. Use “Send invite” in the members table (or invite their email here) to give them workspace access.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="inv-email">Email</Label><Input id="inv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Role</Label><Select value={role} onValueChange={(v) => setRole(v as Role)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{(Object.keys(ROLE_LABEL) as Role[]).filter((r) => r !== "owner").map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1.5"><Label>Team</Label><Select value={team} onValueChange={setTeam}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{teams.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={send}>Send invitation</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function RolesSection() {
  const roles = Object.keys(ROLE_SHORT) as Role[];
  return (
    <SectionCard title="Roles & permissions" description="Default permission matrix for this workspace. Custom roles are planned and not yet available." contentClassName="p-0">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="min-w-[240px]">Permission</TableHead>{roles.map((r) => <TableHead key={r} className="text-center">{ROLE_SHORT[r]}</TableHead>)}</TableRow></TableHeader>
          <TableBody>
            {PERMISSION_GROUPS.map((g) => (
              <Fragment key={g.group}>
                <TableRow className="bg-muted/40 hover:bg-muted/40"><TableCell colSpan={roles.length + 1} className="py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{g.group}</TableCell></TableRow>
                {g.items.map((p) => (
                  <TableRow key={p.key}>
                    <TableCell className="text-sm">{p.label}</TableCell>
                    {roles.map((r) => <TableCell key={r} className="text-center">{can(r, p.key) ? <CheckIcon className="mx-auto h-4 w-4 text-emerald-600" aria-label="Allowed" /> : <MinusIcon className="mx-auto h-4 w-4 text-muted-foreground/50" aria-label="Not allowed" />}</TableCell>)}
                  </TableRow>
                ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
    </SectionCard>
  );
}

export function WorkflowSection() {
  const [statuses, setStatuses] = useState(TASK_STATUS_ORDER.map((s) => ({ id: s, label: TASK_STATUS[s].label, on: true })));
  return (
    <SectionCard title="Task workflow" description="Statuses shown on boards and lists. Core statuses can be renamed but not removed while tasks use them.">
      <ul className="space-y-2">
        {statuses.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2 rounded-md border p-2">
            <GripVerticalIcon className="h-4 w-4 text-muted-foreground" aria-hidden />
            <Input value={s.label} onChange={(e) => setStatuses((x) => x.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} className="h-8" aria-label={`Status ${i + 1} name`} />
            <Switch checked={s.on} disabled={["todo", "completed"].includes(s.id)} onCheckedChange={(v) => setStatuses((x) => x.map((y, j) => (j === i ? { ...y, on: v } : y)))} aria-label={`Enable ${s.label}`} />
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-0">
        <Row label="Require approval for proposed tasks" hint="Interns, supervisors, collaborators — and employees assigning others"><Switch defaultChecked /></Row>
        <Row label="Only reviewers can move tasks to Completed" hint="When a task requires submission"><Switch defaultChecked /></Row>
      </div>
      <div className="mt-4 flex justify-end"><Button onClick={saved}>Save workflow</Button></div>
    </SectionCard>
  );
}

export function DefaultsSection() {
  return (
    <SectionCard title="Project defaults">
      <Row label="Default visibility"><Select defaultValue="members"><SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="workspace">Workspace</SelectItem><SelectItem value="members">Project members</SelectItem><SelectItem value="private">Private</SelectItem></SelectContent></Select></Row>
      <Row label="Create a project channel automatically"><Switch defaultChecked /></Row>
      <Row label="Default task priority"><Select defaultValue="medium"><SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="high">High</SelectItem></SelectContent></Select></Row>
      <div className="mt-4 flex justify-end"><Button onClick={saved}>Save</Button></div>
    </SectionCard>
  );
}

export function ReportingSection() {
  const [schedules, setSchedules] = useState([
    { id: 1, who: "Interns", freq: "daily", due: "18:00", reviewer: "Manager + supervisor" },
    { id: 2, who: "Interns", freq: "weekly", due: "Fri 17:00", reviewer: "Manager + supervisor" },
    { id: 3, who: "Employees", freq: "weekly", due: "Fri 17:00", reviewer: "Manager" },
  ]);
  const fields = ["Completed work", "Progress against objectives", "Work in progress", "Blockers & challenges", "Support required", "Next steps", "Attachments"];
  return (
    <div className="space-y-4">
      <SectionCard title="Reporting schedules" description="Each company configures its own cadence — no universal schedule is assumed." action={<Button size="sm" variant="outline" onClick={() => setSchedules((x) => [...x, { id: Date.now(), who: "Collaborators", freq: "weekly", due: "Fri 17:00", reviewer: "Manager" }])}><PlusIcon className="h-3.5 w-3.5" />Add schedule</Button>} contentClassName="p-0">
        <Table>
          <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Applies to</TableHead><TableHead>Frequency</TableHead><TableHead>Due</TableHead><TableHead>Reviewer</TableHead><TableHead className="w-12" /></TableRow></TableHeader>
          <TableBody>{schedules.map((s) => <TableRow key={s.id}><TableCell className="text-sm">{s.who}</TableCell><TableCell className="text-sm capitalize">{s.freq}</TableCell><TableCell className="text-sm">{s.due} <span className="text-xs text-muted-foreground">(member's local time)</span></TableCell><TableCell className="text-sm">{s.reviewer}</TableCell><TableCell><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSchedules((x) => x.filter((y) => y.id !== s.id))} aria-label="Remove schedule"><XIcon className="h-4 w-4" /></Button></TableCell></TableRow>)}</TableBody>
        </Table>
      </SectionCard>
      <SectionCard title="Required fields">
        {fields.map((f, i) => <Row key={f} label={f}><Select defaultValue={i < 2 || i === 3 || i === 5 ? "required" : "optional"}><SelectTrigger className="w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="required">Required</SelectItem><SelectItem value="optional">Optional</SelectItem><SelectItem value="hidden">Hidden</SelectItem></SelectContent></Select></Row>)}
        <div className="mt-4 flex justify-end"><Button onClick={saved}>Save</Button></div>
      </SectionCard>
    </div>
  );
}

export function TemplatesSection() {
  const tpls = [["Product launch", 4, 12], ["Intern project", 3, 8], ["Research study", 4, 10], ["Client onboarding", 5, 15]] as const;
  return (
    <SectionCard title="Project templates" action={<Button size="sm" onClick={() => toast.info("Save any project as a template from its Settings tab")}><PlusIcon className="h-3.5 w-3.5" />New template</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">{tpls.map(([n, m, t]) => <div key={n} className="rounded-lg border p-3"><p className="font-medium">{n}</p><p className="text-xs text-muted-foreground">{m} milestones · {t} starter tasks</p><Button variant="link" size="sm" className="h-auto px-0" asChild><Link to="/app/projects/new">Use template</Link></Button></div>)}</div>
    </SectionCard>
  );
}

export function NotificationsSection() {
  const kinds = [["Mentions & replies", true, true], ["Task assigned or reassigned", true, true], ["Deadline reminders", true, false], ["Submissions & review decisions", true, true], ["Report reminders", true, true], ["Task approval requests", true, true], ["Membership changes", true, false], ["Handover updates", true, true], ["Invitations", true, false]] as const;
  return (
    <SectionCard title="Notification preferences" description="Personal preferences. Confidential conversations never show message content in email or push previews.">
      <div className="mb-2 hidden grid-cols-[1fr_80px_80px] text-xs font-medium text-muted-foreground sm:grid"><span /><span className="text-center">In-app</span><span className="text-center">Email</span></div>
      {kinds.map(([l, a, e]) => <div key={l} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b py-2.5 last:border-0 sm:grid-cols-[1fr_80px_80px]"><span className="text-sm">{l}</span><Switch defaultChecked={a} className="justify-self-center" aria-label={`${l} in-app`} /><Switch defaultChecked={e} className="justify-self-center" aria-label={`${l} email`} /></div>)}
      <Row label="Daily digest" hint="One email summarising unread activity"><Switch /></Row>
      <div className="mt-4 flex justify-end"><Button onClick={saved}>Save preferences</Button></div>
    </SectionCard>
  );
}

export function OnboardingRulesSection() {
  const rules = [["Everyone", "Company welcome"], ["Role: Intern", "Intern programme"], ["Team: Engineering", "Engineering onboarding"], ["Team: Design & Research", "Design & Research onboarding"], ["Role: Collaborator", "Contractor essentials"], ["Project: Atlas Web App v2", "Atlas v2 project ramp-up"]];
  return (
    <SectionCard title="Onboarding rules" description="New members receive guides and starter tasks automatically when their access is provisioned." action={<Button size="sm" variant="outline" asChild><Link to="/app/onboarding">Manage guides</Link></Button>}>
      <ul className="space-y-2">{rules.map(([w, g]) => <li key={w} className="flex flex-wrap items-center gap-2 rounded-md border p-2.5 text-sm"><span className="rounded bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">When {w}</span>→ assign <span className="font-medium">{g}</span><Switch defaultChecked className="ml-auto" aria-label={`Enable rule ${w}`} /></li>)}</ul>
      <Row label="Required policies must be acknowledged within" hint="Reminders are sent to the member and their manager"><Select defaultValue="7"><SelectTrigger className="w-32"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="3">3 days</SelectItem><SelectItem value="7">7 days</SelectItem><SelectItem value="14">14 days</SelectItem></SelectContent></Select></Row>
    </SectionCard>
  );
}

export function SecuritySection() {
  return (
    <SectionCard title="Security & access">
      <Row label="Single sign-on via Internflare" hint="Members authenticate with their Internflare identity"><StateBadge state="active" /></Row>
      <Row label="Require two-factor authentication"><Switch defaultChecked /></Row>
      <Row label="Access on engagement end" hint="Applied when an internship ends or a member leaves"><Select defaultValue="last-day"><SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="immediate">Revoke immediately</SelectItem><SelectItem value="last-day">Revoke on last day</SelectItem><SelectItem value="7">7-day read-only grace</SelectItem></SelectContent></Select></Row>
      <Row label="External supervisors" hint="Can see only assigned interns' tasks, reports and feedback"><StateBadge state="active" /></Row>
      <Row label="Session timeout"><Select defaultValue="12"><SelectTrigger className="w-32"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="1">1 hour</SelectItem><SelectItem value="12">12 hours</SelectItem><SelectItem value="24">24 hours</SelectItem></SelectContent></Select></Row>
    </SectionCard>
  );
}

export function RetentionSection() {
  return (
    <SectionCard title="Data retention" description="Company-owned records stay when members leave. Personal data is handled per Internflare's privacy policy.">
      <Row label="Project history, tasks, decisions" hint="Retained for the life of the workspace"><span className="text-sm">Indefinite</span></Row>
      <Row label="Messages in channels"><Select defaultValue="forever"><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="forever">Keep forever</SelectItem><SelectItem value="3y">3 years</SelectItem><SelectItem value="1y">1 year</SelectItem></SelectContent></Select></Row>
      <Row label="Direct messages after member leaves"><Select defaultValue="retain"><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="retain">Retain (admins)</SelectItem><SelectItem value="1y">Delete after 1 year</SelectItem></SelectContent></Select></Row>
      <Row label="Export workspace data" hint="Generates an archive for admins"><Button variant="outline" size="sm" onClick={() => toast.info("Export requested — you'll receive an email when ready")}>Request export</Button></Row>
    </SectionCard>
  );
}

export function IntegrationsSection() {
  const items = [["internflareJobs", "Hiring events, paid test tasks and new-hire provisioning", "active"], ["Internflare Platform", "Identity, company profile and supervisor network", "active"], ["Google Calendar", "Sync deadlines and check-ins", "pending"], ["GitHub", "Link pull requests to tasks and submissions", "pending"], ["Slack", "Mirror announcements", "pending"]] as const;
  return (
    <div className="space-y-4">
      <SectionCard title="Integrations" description="Credentials are stored server-side and never shown in the browser.">
        <ul className="divide-y">{items.map(([n, d, s]) => <li key={n} className="flex items-center gap-3 py-3"><PlugIcon className="h-5 w-5 text-brand-purple" /><div className="flex-1"><p className="text-sm font-medium">{n}</p><p className="text-xs text-muted-foreground">{d}</p></div>{s === "active" ? <StateBadge state="active" /> : <Button size="sm" variant="outline" onClick={() => toast.info(`${n} integration is not yet available`, { description: "Planned — contact Internflare to join the beta." })}>Not available yet</Button>}</li>)}</ul>
      </SectionCard>
      <SectionCard title="API access">
        <div className="flex items-center gap-3 rounded-md border bg-muted/40 p-3 text-sm"><KeyRoundIcon className="h-4 w-4" /><span className="flex-1">API keys are managed in the Internflare admin console. Secret values are never displayed here.</span></div>
      </SectionCard>
    </div>
  );
}

export function BillingSection() {
  return (
    <div className="space-y-4">
      <SectionCard title="Plan & usage">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-lg font-semibold">Growth plan</p><p className="text-sm text-muted-foreground">$249 / month · renews {fmtDate(new Date(Date.now() + 15 * 864e5).toISOString())}</p></div><Button variant="outline" asChild><Link to="/app/compensation">Billing records</Link></Button></div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[["Active members", 12, 25], ["Projects", 6, 20], ["Storage (GB)", 14, 50]].map(([l, v, m]) => <div key={l as string}><div className="mb-1 flex justify-between text-xs"><span>{l}</span><span className="tabular-nums">{v} / {m}</span></div><ProgressBar value={((v as number) / (m as number)) * 100} /></div>)}
        </div>
      </SectionCard>
      <PendingFeature label="Plan changes are handled by Internflare" description="Upgrades and cancellations will be available here once billing self-service is enabled." />
    </div>
  );
}

export function ArchivedSection() {
  const archived = projects.filter((p) => p.status === "archived" || p.status === "completed");
  return (
    <SectionCard title="Archived projects & retained history" description="Read-only. Tasks, files, conversations and decisions are preserved." contentClassName="p-0">
      <ul className="divide-y">{archived.map((p) => <li key={p.id} className="flex items-center gap-3 px-4 py-3"><ArchiveIcon className="h-4 w-4 text-muted-foreground" /><Link to={`/app/projects/${p.id}`} className="flex-1 text-sm font-medium hover:text-primary">{p.name}</Link><ProjectStatusBadge status={p.status} /><span className="text-xs text-muted-foreground">Ended {fmtDate(p.due)}</span></li>)}</ul>
      <div className="flex items-center gap-2 border-t px-4 py-3 text-xs text-muted-foreground"><ShieldAlertIcon className="h-3.5 w-3.5" />Former members' contributions remain attributed in these records.</div>
    </SectionCard>
  );
}

export const SECTION_TITLES = {
  profile: "Company profile", members: "Members & invitations", roles: "Roles & permissions", workflow: "Task workflow", defaults: "Project defaults",
  reporting: "Reporting schedules", templates: "Project templates", notifications: "Notification preferences", "onboarding-rules": "Onboarding rules",
  security: "Security & access", retention: "Data retention", integrations: "Integrations", billing: "Plan & usage", archived: "Archived projects",
} as const;

