import { useReducer } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { CheckCircle2Icon, CircleIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { PageHeader, PermissionDenied, ProgressBar, SectionCard, StateBadge } from "@/polymet/components/shared";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { ROLE_LABEL } from "@/polymet/lib/permissions";
import { onboardingGuides } from "@/polymet/data/knowledge-data";
import type { Role } from "@/polymet/lib/types";

const STEPS = ["Company & workspace", "Company profile", "Workspace preferences", "Teams & departments", "Invite teammates", "First project", "Reporting frequency", "Onboarding materials"];

interface SetupState {
  step: number;
  done: boolean[];
  teams: string[];
  invites: { email: string; role: Role }[];
  freq: string;
}
type SetupAction =
  | { type: "patch"; patch: Partial<SetupState> }
  | { type: "stepSet"; value: number }
  | { type: "stepUpdate"; update: (step: number) => number }
  | { type: "doneUpdate"; update: (done: boolean[]) => boolean[] }
  | { type: "teamsUpdate"; update: (teams: string[]) => string[] }
  | { type: "invitesUpdate"; update: (invites: { email: string; role: Role }[]) => { email: string; role: Role }[] };
const setupInitial: SetupState = {
  step: 4,
  done: [true, true, true, true, false, false, false, false],
  teams: ["Leadership", "Engineering", "Design & Research", "Growth"],
  invites: [{ email: "", role: "employee" }],
  freq: "weekly",
};
function setupReducer(state: SetupState, action: SetupAction): SetupState {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
    case "stepSet": return { ...state, step: action.value };
    case "stepUpdate": return { ...state, step: action.update(state.step) };
    case "doneUpdate": return { ...state, done: action.update(state.done) };
    case "teamsUpdate": return { ...state, teams: action.update(state.teams) };
    case "invitesUpdate": return { ...state, invites: action.update(state.invites) };
  }
}

export function SetupPage() {
  const ws = useWorkspace();
  const [state, dispatch] = useReducer(setupReducer, setupInitial);
  const { step, done, teams, invites, freq } = state;
  const setStep = (value: number | ((step: number) => number)) => dispatch(typeof value === "function" ? { type: "stepUpdate", update: value } : { type: "stepSet", value });
  const setDone = (update: (done: boolean[]) => boolean[]) => dispatch({ type: "doneUpdate", update });
  const setTeams = (update: (teams: string[]) => string[]) => dispatch({ type: "teamsUpdate", update });
  const setInvites = (update: (invites: { email: string; role: Role }[]) => { email: string; role: Role }[]) => dispatch({ type: "invitesUpdate", update });
  const setFreq = (value: string) => dispatch({ type: "patch", patch: { freq: value } });

  if (!ws.can("workspace.settings")) return <PermissionDenied description="Workspace setup is available to company owners and administrators." />;

  const pct = Math.round((done.filter(Boolean).length / STEPS.length) * 100);
  const complete = (i: number) => {
    setDone((d) => d.map((x, j) => (j === i ? true : x)));
    toast.success(`${STEPS[i]} saved`);
    if (i < STEPS.length - 1) setStep(i + 1);
  };

  return (
    <div>
      <PageHeader title="Set up your workspace" description="Complete setup at your own pace — progress is saved after each step." actions={<Button variant="outline" asChild><Link to="/app">Finish later</Link></Button>} />
      <div className="grid gap-4 lg:grid-cols-[280px_1fr] [&>*]:min-w-0">
        <aside className="space-y-3">
          <div className="rounded-lg border bg-card p-4">
            <div className="flex justify-between text-sm font-medium"><span>Setup progress</span><span className="tabular-nums">{pct}%</span></div>
            <ProgressBar value={pct} className="mt-2" />
          </div>
          <nav aria-label="Setup steps">
            <ol className="space-y-0.5">
              {STEPS.map((s, i) => (
                <li key={s}>
                  <button onClick={() => setStep(i)} className={cn("flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm hover:bg-muted/60", step === i && "bg-orange-50 font-medium dark:bg-orange-950/30")} aria-current={step === i ? "step" : undefined}>
                    {done[i] ? <CheckCircle2Icon className="h-4 w-4 text-emerald-600" aria-label="Complete" /> : <CircleIcon className="h-4 w-4 text-muted-foreground" aria-label="Incomplete" />}{s}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <SectionCard title={`Step ${step + 1} · ${STEPS[step]}`}>
          <div className="space-y-4">
            {step === 0 && <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="s-co">Company name</Label><Input id="s-co" defaultValue={ws.workspace.company} /></div><div className="space-y-1.5"><Label htmlFor="s-ws">Workspace name</Label><Input id="s-ws" defaultValue={ws.workspace.name} /></div></div>}
            {step === 1 && <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5"><Label>Industry</Label><Select defaultValue="software"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="software">Software & SaaS</SelectItem><SelectItem value="health">Healthcare</SelectItem><SelectItem value="finance">Financial services</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select></div><div className="space-y-1.5"><Label>Company size</Label><Select defaultValue="11-50"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="1-10">1–10</SelectItem><SelectItem value="11-50">11–50</SelectItem><SelectItem value="51-200">51–200</SelectItem></SelectContent></Select></div><div className="space-y-1.5 sm:col-span-2"><Label htmlFor="s-web">Website</Label><Input id="s-web" defaultValue="" placeholder="https://example.com" /></div></div>}
            {step === 2 && <div className="space-y-3">{[["Week starts on Monday", true], ["Allow members to create channels", false], ["Allow employees to assign tasks to teammates", true], ["Require manager approval for tasks proposed by interns", true]].map(([l, v]) => <label key={l as string} className="flex items-center justify-between rounded-md border p-3 text-sm">{l as string}<Switch defaultChecked={v as boolean} /></label>)}</div>}
            {step === 3 && (
              <div className="space-y-2">
                {teams.map((t, i) => <div key={i} className="flex gap-2"><Input value={t} onChange={(e) => setTeams((x) => x.map((y, j) => (j === i ? e.target.value : y)))} aria-label={`Team ${i + 1}`} /><Button variant="ghost" size="icon" onClick={() => setTeams((x) => x.filter((_, j) => j !== i))} aria-label="Remove team"><Trash2Icon className="h-4 w-4" /></Button></div>)}
                <Button variant="ghost" size="sm" onClick={() => setTeams((x) => [...x, ""])}><PlusIcon className="h-3.5 w-3.5" />Add team</Button>
              </div>
            )}
            {step === 4 && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Invitations stay <span className="font-medium text-foreground">pending</span> until the recipient accepts. They expire after 7 days and can be revoked.</p>
                {invites.map((inv, i) => (
                  <div key={i} className="flex flex-col gap-2 sm:flex-row">
                    <Input type="email" placeholder="name@company.com" value={inv.email} onChange={(e) => setInvites((x) => x.map((y, j) => (j === i ? { ...y, email: e.target.value } : y)))} aria-label="Email" />
                    <Select value={inv.role} onValueChange={(v) => setInvites((x) => x.map((y, j) => (j === i ? { ...y, role: v as Role } : y)))}><SelectTrigger className="sm:w-60" aria-label="Role"><SelectValue /></SelectTrigger><SelectContent>{(Object.keys(ROLE_LABEL) as Role[]).filter((r) => r !== "owner").map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent></Select>
                  </div>
                ))}
                <Button variant="ghost" size="sm" onClick={() => setInvites((x) => [...x, { email: "", role: "employee" }])}><PlusIcon className="h-3.5 w-3.5" />Add another</Button>
                <div className="rounded-md bg-muted/40 p-3 text-xs"><p className="mb-1 font-medium">Already sent</p><p className="flex items-center gap-2">ifeoma.nwosu@gmail.com <StateBadge state="pending" /></p></div>
              </div>
            )}
            {step === 5 && <div className="space-y-3"><p className="text-sm text-muted-foreground">Create a project now or skip — you can use a template.</p><Button asChild><Link to="/app/projects/new">Open project creator</Link></Button></div>}
            {step === 6 && (
              <RadioGroup value={freq} onValueChange={setFreq} className="gap-2">
                {[["daily", "Daily reports", "Short end-of-day updates"], ["weekly", "Weekly reports", "Friday summaries with blockers and next steps"], ["both", "Daily for interns, weekly for everyone else", "Configurable per role"], ["none", "No scheduled reports", "You can enable later"]].map(([v, l, d]) => <label key={v} className="flex items-start gap-3 rounded-md border p-3 text-sm has-[:checked]:border-primary"><RadioGroupItem value={v} className="mt-0.5" /><span><span className="font-medium">{l}</span><span className="block text-xs text-muted-foreground">{d}</span></span></label>)}
              </RadioGroup>
            )}
            {step === 7 && <div className="space-y-2">{onboardingGuides.map((g) => <label key={g.id} className="flex items-center gap-2.5 text-sm"><Checkbox defaultChecked={g.status === "published"} />{g.title} <span className="text-xs text-muted-foreground">· {g.audience}</span></label>)}<Button variant="outline" size="sm" asChild><Link to="/app/onboarding">Manage guides</Link></Button></div>}
            <div className="flex justify-between border-t pt-4">
              <Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</Button>
              <div className="flex gap-2"><Button variant="outline" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>Skip for now</Button><Button onClick={() => complete(step)}>{step === 4 ? "Send invitations" : "Save & continue"}</Button></div>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
