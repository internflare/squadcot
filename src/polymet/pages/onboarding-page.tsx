import { useReducer, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  BookOpenIcon, CalendarIcon, CheckCircle2Icon, CircleIcon, FileCheckIcon, KeyRoundIcon, ListChecksIcon, PartyPopperIcon, PlusIcon, SparklesIcon, UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { AvatarStack, MemberName, PageHeader, ProgressBar, SectionCard, StateBadge, UserAvatar } from "@/polymet/components/shared";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtShort } from "@/polymet/lib/dates";
import { myOnboarding, onboardingGuides, docs } from "@/polymet/data/knowledge-data";
import { memberById, teamById } from "@/polymet/data/workspace-data";
import type { OnboardingGuide, OnboardingItem } from "@/polymet/lib/types";

const KIND: Record<OnboardingItem["kind"], LucideIcon> = { welcome: SparklesIcon, policy: FileCheckIcon, resource: BookOpenIcon, task: ListChecksIcon, meeting: CalendarIcon, access: KeyRoundIcon };

export function OnboardingPage() {
  const ws = useWorkspace();
  const manager = ws.can("onboarding.manage");
  return (
    <div>
      <PageHeader title="Onboarding" description={manager ? "Manage onboarding guides and track new members' progress." : `Everything you need to get started at ${ws.workspace.company}.`} />
      {manager ? (
        <Tabs defaultValue="manage">
          <TabsList className="mb-4 h-9 max-w-full justify-start overflow-x-auto"><TabsTrigger value="manage">Guides & rules</TabsTrigger><TabsTrigger value="progress">Member progress</TabsTrigger><TabsTrigger value="preview">Preview member view</TabsTrigger></TabsList>
          <TabsContent value="manage"><GuideManager /></TabsContent>
          <TabsContent value="progress"><ProgressReview /></TabsContent>
          <TabsContent value="preview"><MyOnboarding /></TabsContent>
        </Tabs>
      ) : <MyOnboarding />}
    </div>
  );
}

function MyOnboarding() {
  const ws = useWorkspace();
  const [items, setItems] = useState(myOnboarding);
  const done = items.filter((i) => i.done).length;
  const pct = Math.round((done / items.length) * 100);
  const requiredLeft = items.filter((i) => i.required && !i.done).length;
  const toggle = (id: string) => setItems((x) => x.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
  const groups: { title: string; kinds: OnboardingItem["kind"][] }[] = [
    { title: "Welcome & access", kinds: ["welcome", "access", "meeting"] },
    { title: "Required policies", kinds: ["policy"] },
    { title: "Assigned resources", kinds: ["resource"] },
    { title: "Introductory tasks", kinds: ["task"] },
  ];
  const team = ws.visibleMembers.filter((m) => m.teamId === ws.me.teamId && m.id !== ws.meId && m.status === "active");

  return (
    <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
      <div className="space-y-4 lg:col-span-2">
        <div className="rounded-lg border bg-gradient-to-br from-orange-50 to-white p-5 dark:from-orange-950/30 dark:to-background">
          {requiredLeft === 0 ? (
            <div className="flex items-start gap-3"><PartyPopperIcon className="h-6 w-6 text-primary" /><div><p className="font-semibold">Required onboarding complete</p><p className="text-sm text-muted-foreground">Your manager has been notified. Optional items remain available any time.</p></div></div>
          ) : (
            <>
              <p className="text-sm font-medium text-orange-900 dark:text-orange-200">Welcome to the team, {ws.me.name.split(" ")[0]} 👋</p>
              <p className="mt-1 text-sm text-muted-foreground">Your checklist is tailored to your role ({ws.role}), team ({teamById(ws.me.teamId)?.name}) and projects. {requiredLeft} required items left.</p>
            </>
          )}
          <div className="mt-4 flex items-center gap-3"><ProgressBar value={pct} className="h-2" /><span className="text-sm font-semibold tabular-nums">{pct}%</span></div>
        </div>
        {groups.map((g) => {
          const list = items.filter((i) => g.kinds.includes(i.kind));
          if (!list.length) return null;
          return (
            <SectionCard key={g.title} title={g.title} contentClassName="p-0">
              <ul className="divide-y">
                {list.map((i) => {
                  const Icon = KIND[i.kind];
                  return (
                    <li key={i.id} className="flex items-start gap-3 px-4 py-3">
                      <button onClick={() => toggle(i.id)} className="mt-0.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={i.done ? `Mark ${i.title} incomplete` : `Mark ${i.title} complete`} aria-pressed={i.done}>
                        {i.done ? <CheckCircle2Icon className="h-5 w-5 text-emerald-600" /> : <CircleIcon className="h-5 w-5 text-muted-foreground" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={cn("text-sm font-medium", i.done && "text-muted-foreground line-through")}>{i.title}</p>
                        <p className="text-xs text-muted-foreground">{i.description}</p>
                      </div>
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      {i.required && <span className="text-[11px] font-medium text-muted-foreground">Required</span>}
                      {i.docId && <Button variant="ghost" size="sm" className="h-7" asChild><Link to={`/app/knowledge/documents?doc=${i.docId}`}>{i.kind === "policy" ? "Read & acknowledge" : "Open"}</Link></Button>}
                      {i.taskId && <Button variant="ghost" size="sm" className="h-7" asChild><Link to={`/app/tasks/${i.taskId}`}>Open task</Link></Button>}
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          );
        })}
      </div>
      <div className="space-y-4">
        <SectionCard title="Your people">
          <dl className="space-y-3 text-sm">
            {ws.me.managerId && <div><dt className="text-xs text-muted-foreground">Manager</dt><dd><MemberName id={ws.me.managerId} sub={memberById(ws.me.managerId)?.title} /></dd></div>}
            {ws.me.supervisorId && <div><dt className="text-xs text-muted-foreground">External supervisor</dt><dd><MemberName id={ws.me.supervisorId} sub={memberById(ws.me.supervisorId)?.organisation} /></dd></div>}
          </dl>
        </SectionCard>
        <SectionCard title={`${teamById(ws.me.teamId)?.name} team`}>
          <ul className="space-y-2">{team.slice(0, 6).map((m) => <li key={m.id}><Link to={`/app/people/${m.id}`} className="flex items-center gap-2 hover:text-primary"><UserAvatar memberId={m.id} size="sm" showStatus /><span className="text-sm">{m.name}<span className="block text-xs text-muted-foreground">{m.title}</span></span></Link></li>)}</ul>
        </SectionCard>
        <SectionCard title="Your projects">
          <ul className="space-y-2">{ws.visibleProjects.filter((p) => p.memberIds.includes(ws.meId)).map((p) => <li key={p.id}><Link to={`/app/projects/${p.id}`} className="text-sm hover:text-primary">{p.name}</Link><p className="text-xs text-muted-foreground line-clamp-1">{p.description}</p></li>)}</ul>
        </SectionCard>
      </div>
    </div>
  );
}

interface GuideManagerState {
  guides: OnboardingGuide[];
  open: boolean;
  title: string;
  scope: OnboardingGuide["scope"];
  audience: string;
  resources: string[];
  starter: string;
  assignees: string[];
}
type GuideManagerAction =
  | { type: "patch"; patch: Partial<GuideManagerState> }
  | { type: "guidesUpdate"; update: (guides: OnboardingGuide[]) => OnboardingGuide[] }
  | { type: "resourcesUpdate"; update: (resources: string[]) => string[] }
  | { type: "assigneesUpdate"; update: (assignees: string[]) => string[] };
const guideManagerInitial: GuideManagerState = {
  guides: onboardingGuides,
  open: false,
  title: "",
  scope: "team",
  audience: "",
  resources: [],
  starter: "",
  assignees: [],
};
function guideManagerReducer(state: GuideManagerState, action: GuideManagerAction): GuideManagerState {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
    case "guidesUpdate": return { ...state, guides: action.update(state.guides) };
    case "resourcesUpdate": return { ...state, resources: action.update(state.resources) };
    case "assigneesUpdate": return { ...state, assignees: action.update(state.assignees) };
  }
}

function GuideManager() {
  const ws = useWorkspace();
  const [state, dispatch] = useReducer(guideManagerReducer, guideManagerInitial);
  const { guides, open, title, scope, audience, resources, starter, assignees } = state;
  const setGuides = (update: (guides: OnboardingGuide[]) => OnboardingGuide[]) => dispatch({ type: "guidesUpdate", update });
  const setOpen = (value: boolean) => dispatch({ type: "patch", patch: { open: value } });
  const setTitle = (value: string) => dispatch({ type: "patch", patch: { title: value } });
  const setScope = (value: OnboardingGuide["scope"]) => dispatch({ type: "patch", patch: { scope: value } });
  const setAudience = (value: string) => dispatch({ type: "patch", patch: { audience: value } });
  const setResources = (update: (resources: string[]) => string[]) => dispatch({ type: "resourcesUpdate", update });
  const setStarter = (value: string) => dispatch({ type: "patch", patch: { starter: value } });
  const setAssignees = (update: (assignees: string[]) => string[]) => dispatch({ type: "assigneesUpdate", update });

  const save = (publish: boolean) => {
    if (!title.trim()) return toast.error("Give the guide a title.");
    setGuides((g) => [{ id: `og-${Date.now()}`, title, audience: audience || scope, scope, items: resources.length, starterTasks: starter ? 1 : 0, assignedTo: assignees, ownerId: ws.meId, status: publish ? "published" : "draft", updatedAt: new Date().toISOString() }, ...g]);
    setOpen(false); setTitle(""); setResources(() => []); setStarter(""); setAssignees(() => []);
    toast.success(publish ? "Guide published and assigned" : "Draft saved");
  };

  return (
    <div className="space-y-4">
      <SectionCard title="Onboarding guides" action={<Button size="sm" onClick={() => setOpen(true)}><PlusIcon className="h-3.5 w-3.5" />New guide</Button>} contentClassName="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="min-w-[200px]">Guide</TableHead><TableHead>Scope</TableHead><TableHead>Items</TableHead><TableHead>Starter tasks</TableHead><TableHead>Assigned</TableHead><TableHead>Owner</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {guides.map((g) => (
                <TableRow key={g.id}>
                  <TableCell><p className="font-medium">{g.title}</p><p className="text-xs text-muted-foreground">{g.audience} · updated {fmtShort(g.updatedAt)}</p></TableCell>
                  <TableCell className="capitalize text-sm">{g.scope}</TableCell>
                  <TableCell className="tabular-nums">{g.items}</TableCell>
                  <TableCell className="tabular-nums">{g.starterTasks}</TableCell>
                  <TableCell>{g.assignedTo.length ? <AvatarStack ids={g.assignedTo} max={4} size="xs" /> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                  <TableCell><MemberName id={g.ownerId} /></TableCell>
                  <TableCell><StateBadge state={g.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
      <SectionCard title="Assignment rules" description="New members automatically receive guides matching their role, team and projects.">
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2"><UsersIcon className="h-4 w-4 text-brand-purple" />Everyone → <span className="font-medium">Company welcome</span></li>
          <li className="flex items-center gap-2"><UsersIcon className="h-4 w-4 text-brand-purple" />Role: Intern → <span className="font-medium">Intern programme</span> + supervisor intro call</li>
          <li className="flex items-center gap-2"><UsersIcon className="h-4 w-4 text-brand-purple" />Team: Engineering → <span className="font-medium">Engineering onboarding</span> (3 starter tasks)</li>
          <li className="flex items-center gap-2"><UsersIcon className="h-4 w-4 text-brand-purple" />Role: Collaborator → <span className="font-medium">Contractor essentials</span></li>
        </ul>
        <Button variant="outline" size="sm" className="mt-3" asChild><Link to="/app/settings/onboarding-rules">Edit rules</Link></Button>
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader><DialogTitle>New onboarding guide</DialogTitle><DialogDescription>Bundle resources, required policies and starter tasks for a company, team, role or project.</DialogDescription></DialogHeader>
          <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
            <div className="space-y-1.5"><Label htmlFor="g-title">Title</Label><Input id="g-title" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Organise by</Label><Select value={scope} onValueChange={(v) => setScope(v as OnboardingGuide["scope"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="company">Company</SelectItem><SelectItem value="team">Team</SelectItem><SelectItem value="role">Role</SelectItem><SelectItem value="project">Project</SelectItem></SelectContent></Select></div>
              <div className="space-y-1.5"><Label htmlFor="g-aud">Audience</Label><Input id="g-aud" value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="e.g. Design & Research" /></div>
            </div>
            <div className="space-y-1.5">
              <Label>Resources & policies</Label>
              <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2">
                {docs.filter((d) => d.status === "published").map((d) => <label key={d.id} className="flex items-center gap-2 text-sm"><Checkbox checked={resources.includes(d.id)} onCheckedChange={(v) => setResources((x) => (v ? [...x, d.id] : x.filter((y) => y !== d.id)))} />{d.title}<span className="text-xs text-muted-foreground">· {d.type}</span></label>)}
              </div>
              <Button variant="ghost" size="sm" onClick={() => toast.info("Paste a link or upload — storage integration pending")}><PlusIcon className="h-3.5 w-3.5" />Upload or link a resource</Button>
            </div>
            <div className="space-y-1.5"><Label htmlFor="g-starter">Starter task (optional)</Label><Textarea id="g-starter" rows={2} value={starter} onChange={(e) => setStarter(e.target.value)} placeholder="A small first contribution, e.g. Fix a copy typo on the help centre" /></div>
            <div className="space-y-1.5">
              <Label>Assign to</Label>
              <div className="flex flex-wrap gap-2">{ws.visibleMembers.filter((m) => m.onboardingProgress !== undefined || m.status === "pending").map((m) => <label key={m.id} className="flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs"><Checkbox checked={assignees.includes(m.id)} onCheckedChange={(v) => setAssignees((x) => (v ? [...x, m.id] : x.filter((y) => y !== m.id)))} />{m.name}</label>)}</div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => save(false)}>Save draft</Button><Button onClick={() => save(true)}>Publish & assign</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProgressReview() {
  const ws = useWorkspace();
  const people = ws.visibleMembers.filter((m) => m.onboardingProgress !== undefined);
  return (
    <SectionCard title="Onboarding completion" contentClassName="p-0">
      <ul className="divide-y">
        {people.map((m) => (
          <li key={m.id} className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[1.2fr_1fr_auto]">
            <Link to={`/app/people/${m.id}`} className="hover:text-primary"><MemberName id={m.id} sub={m.title} /></Link>
            <div className="flex items-center gap-2"><ProgressBar value={m.onboardingProgress ?? 0} tone={m.onboardingProgress === 100 ? "success" : "purple"} /><span className="w-10 text-right text-xs tabular-nums">{m.onboardingProgress}%</span></div>
            <div className="flex items-center gap-2">
              {m.status === "pending" ? <StateBadge state="pending" /> : m.onboardingProgress === 100 ? <StateBadge state="completed" /> : <StateBadge state="in-progress" />}
              {m.status === "pending" && ws.can("members.invite") && <Button size="sm" variant="outline" onClick={() => toast.success(`Access provisioned for ${m.name}`, { description: "Role-based onboarding materials released." })}>Provision access</Button>}
            </div>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
