import { useReducer } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { CheckCircle2Icon, FlagIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MemberName, PageHeader, PermissionDenied, RoleBadge, SectionCard } from "@/polymet/components/shared";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { PRIORITY } from "@/polymet/components/shared";
import type { Milestone, Priority, Project, ProjectStatus } from "@/polymet/lib/types";
import { DatePicker, parseIsoDay } from "@/polymet/components/date-picker";

const TEMPLATES = [
  { id: "blank", name: "Blank project", milestones: [] as string[] },
  { id: "product", name: "Product launch", milestones: ["Discovery", "Build", "Beta", "Launch"] },
  { id: "intern", name: "Intern project", milestones: ["Onboarding", "Mid-point review", "Final presentation"] },
  { id: "research", name: "Research study", milestones: ["Plan", "Recruit", "Sessions", "Synthesis"] },
];

type MilestoneStatus = Milestone["status"];

interface MilestoneDraft {
  /** Set for milestones that already exist on the server; absent for newly added rows. */
  id?: string;
  title: string;
  due: string;
  status: MilestoneStatus;
}

interface FormState {
  template: string;
  name: string;
  description: string;
  objectives: string[];
  ownerId: string;
  memberIds: string[];
  /** Plain calendar days (YYYY-MM-DD); converted to ISO timestamps on save. */
  start: string;
  due: string;
  status: ProjectStatus;
  priority: Priority;
  ms: MilestoneDraft[];
  workstreams: string;
  visibility: string;
  errors: Record<string, string>;
  saved: boolean;
  submitting: boolean;
}

type FormAction =
  | { type: "patch"; patch: Partial<FormState> }
  | { type: "reset"; state: FormState }
  | { type: "template"; id: string }
  | { type: "ms/add" }
  | { type: "ms/update"; index: number; patch: Partial<MilestoneDraft> }
  | { type: "ms/remove"; index: number };

function blankState(meId: string): FormState {
  return {
    template: "blank",
    name: "",
    description: "",
    objectives: [""],
    ownerId: meId,
    memberIds: [meId],
    start: new Date().toISOString().slice(0, 10),
    due: "",
    status: "planning",
    priority: "medium",
    ms: [],
    workstreams: "",
    visibility: "members",
    errors: {},
    saved: false,
    submitting: false,
  };
}

function editStateFor(project: Project, existing: Milestone[], meId: string): FormState {
  return {
    ...blankState(meId),
    name: project.name,
    description: project.description,
    objectives: project.objectives.length ? project.objectives : [""],
    ownerId: project.ownerId || meId,
    memberIds: project.memberIds,
    start: project.start.slice(0, 10),
    due: project.due.slice(0, 10),
    status: project.status,
    priority: project.priority,
    visibility: project.visibility,
    workstreams: project.workstreams.join(", "),
    ms: existing.map((m) => ({ id: m.id, title: m.title, due: m.due.slice(0, 10), status: m.status })),
  };
}

function formReducer(state: FormState, action: FormAction): FormState {
  switch (action.type) {
    case "patch":
      return { ...state, ...action.patch };
    case "reset":
      return action.state;
    case "template":
      return {
        ...state,
        template: action.id,
        ms: (TEMPLATES.find((t) => t.id === action.id)?.milestones ?? []).map((title) => ({ title, due: "", status: "upcoming" })),
      };
    case "ms/add":
      return { ...state, ms: [...state.ms, { title: "", due: "", status: "upcoming" }] };
    case "ms/update":
      return { ...state, ms: state.ms.map((m, i) => (i === action.index ? { ...m, ...action.patch } : m)) };
    case "ms/remove":
      return { ...state, ms: state.ms.filter((_, i) => i !== action.index) };
    default:
      return state;
  }
}

const dayIso = (day: string, time: string) => new Date(`${day}T${time}`).toISOString();

export function ProjectFormPage() {
  const ws = useWorkspace();
  const navigate = useNavigate();
  const { projectId } = useParams();
  const editing = Boolean(projectId);
  const project = editing ? ws.projects.find((p) => p.id === projectId) : undefined;
  const existingMs = project ? ws.milestones.filter((m) => m.projectId === project.id) : [];

  const [form, dispatch] = useReducer(formReducer, undefined, () =>
    project ? editStateFor(project, existingMs, ws.meId) : blankState(ws.meId),
  );
  const { template, name, description, objectives, ownerId, memberIds, start, due, status, priority, ms, workstreams, visibility, errors, saved, submitting } = form;

  const canManage = project ? ws.can("projects.manage") || project.ownerId === ws.meId : ws.can("projects.create");
  if (!canManage) return <PermissionDenied description="Only company admins and managers can create or edit projects in this workspace." />;
  if (editing && !project) {
    return <PermissionDenied title="Project not found" description="It may have been removed or the link is incorrect." />;
  }

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Project name is required.";
    if (!due) e.due = "Set a target completion date.";
    else if (due < start) e.due = "Target date must be after the start date.";
    dispatch({ type: "patch", patch: { errors: e } });
    if (Object.keys(e).length) return;

    const startIso = dayIso(start, "09:00:00");
    const fields = {
      name: name.trim(),
      description: description.trim(),
      objectives: objectives.map((o) => o.trim()).filter(Boolean),
      ownerId,
      memberIds,
      start: startIso,
      due: dayIso(due, "17:00:00"),
      status,
      priority,
      visibility,
      workstreams: workstreams.split(",").map((w) => w.trim()).filter(Boolean),
    };

    if (editing && project) {
      dispatch({ type: "patch", patch: { submitting: true } });
      let ok = await actions.updateProject(project.id, fields);
      if (ok) {
        for (const m of ms) {
          if (!m.title.trim() || !m.due) continue;
          const body = { title: m.title.trim(), due: dayIso(m.due, "17:00:00"), status: m.status };
          ok = (m.id ? await actions.updateMilestone(m.id, body) : await actions.addMilestone(project.id, { ...body, start: startIso })) && ok;
        }
        // Milestones deleted in the editor are removed after the surviving ones are saved.
        for (const original of existingMs) {
          if (!ms.some((m) => m.id === original.id)) ok = (await actions.deleteMilestone(original.id)) && ok;
        }
      }
      dispatch({ type: "patch", patch: { submitting: false } });
      if (ok) {
        toast.success("Project updated");
        navigate(`/app/projects/${project.id}`);
      }
      return;
    }

    actions.createProject({ ...fields, milestones: ms.map((m) => ({ title: m.title, due: m.due })) });
    dispatch({ type: "patch", patch: { saved: true } });
    toast.success("Project created", { description: `${name} · ${memberIds.length} members notified` });
  };

  if (saved) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <CheckCircle2Icon className="mx-auto h-10 w-10 text-emerald-600" />
        <h1 className="mt-3 text-xl font-semibold">{name} is ready</h1>
        <p className="mt-1 text-sm text-muted-foreground">You can edit the project, its dates, members and milestones at any time from the project page.</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button variant="outline" asChild><Link to="/app/projects">Back to projects</Link></Button>
          <Button onClick={() => dispatch({ type: "reset", state: blankState(ws.meId) })}>Create another</Button>
        </div>
      </div>
    );
  }

  const candidates = ws.visibleMembers.filter((m) => m.status === "active" && m.role !== "supervisor");

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title={editing ? "Edit project" : "Create project"}
        description={editing ? "Update details, dates, people and milestones. Changes apply immediately." : "Define objectives, ownership and milestones. You can edit everything later."}
        actions={
          <>
            <Button variant="outline" asChild><Link to={editing && project ? `/app/projects/${project.id}` : "/app/projects"}>Cancel</Link></Button>
            <Button onClick={() => void submit()} disabled={submitting}>{editing ? "Save changes" : "Create project"}</Button>
          </>
        }
      />
      <div className="space-y-4">
        {!editing && (
          <SectionCard title="Start from a template">
            <div className="grid gap-2 sm:grid-cols-4">
              {TEMPLATES.map((t) => (
                <button key={t.id} onClick={() => dispatch({ type: "template", id: t.id })} className={`rounded-lg border p-3 text-left text-sm transition hover:border-primary/50 ${template === t.id ? "border-primary bg-orange-50/60 dark:bg-orange-950/30" : ""}`} aria-pressed={template === t.id}>
                  <span className="font-medium">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">{t.milestones.length ? `${t.milestones.length} milestones` : "Start empty"}</span>
                </button>
              ))}
            </div>
          </SectionCard>
        )}

        <SectionCard title="Basics">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="p-name">Project name</Label>
              <Input id="p-name" value={name} onChange={(e) => dispatch({ type: "patch", patch: { name: e.target.value } })} aria-invalid={!!errors.name} aria-describedby="p-name-err" />
              {errors.name && <p id="p-name-err" className="text-xs text-destructive">{errors.name}</p>}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="p-desc">Description</Label>
              <Textarea id="p-desc" rows={3} value={description} onChange={(e) => dispatch({ type: "patch", patch: { description: e.target.value } })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Objectives</Label>
              {objectives.map((o, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={o} onChange={(e) => dispatch({ type: "patch", patch: { objectives: objectives.map((y, j) => (j === i ? e.target.value : y)) } })} placeholder={`Objective ${i + 1}`} aria-label={`Objective ${i + 1}`} />
                  {objectives.length > 1 && <Button variant="ghost" size="icon" onClick={() => dispatch({ type: "patch", patch: { objectives: objectives.filter((_, j) => j !== i) } })} aria-label="Remove objective"><XIcon className="h-4 w-4" /></Button>}
                </div>
              ))}
              <Button variant="ghost" size="sm" onClick={() => dispatch({ type: "patch", patch: { objectives: [...objectives, ""] } })}><PlusIcon className="h-3.5 w-3.5" />Add objective</Button>
            </div>
            <div className="space-y-1.5"><Label htmlFor="p-start">Start date</Label><DatePicker id="p-start" value={start} onChange={(v) => dispatch({ type: "patch", patch: { start: v } })} /></div>
            <div className="space-y-1.5">
              <Label htmlFor="p-due">Target completion</Label>
              <DatePicker id="p-due" value={due} onChange={(v) => dispatch({ type: "patch", patch: { due: v } })} invalid={!!errors.due} fromDate={parseIsoDay(start)} placeholder="Pick target date" />
              {errors.due && <p className="text-xs text-destructive">{errors.due}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => dispatch({ type: "patch", patch: { status: v as ProjectStatus } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="planning">Planning</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="on-hold">On hold</SelectItem><SelectItem value="completed">Completed</SelectItem>{editing && <SelectItem value="archived">Archived</SelectItem>}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => dispatch({ type: "patch", patch: { priority: v as Priority } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{(Object.keys(PRIORITY) as Priority[]).map((p) => <SelectItem key={p} value={p}>{PRIORITY[p].label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="p-ws">Related workstreams</Label><Input id="p-ws" value={workstreams} onChange={(e) => dispatch({ type: "patch", patch: { workstreams: e.target.value } })} placeholder="Comma-separated, e.g. Research, Build, Launch" /></div>
          </div>
        </SectionCard>

        <SectionCard title="People" description="Only active workspace members can be added. External supervisors can't be added to company projects.">
          <div className="mb-4 max-w-xs space-y-1.5">
            <Label>Owner</Label>
            <Select value={ownerId} onValueChange={(v) => dispatch({ type: "patch", patch: { ownerId: v } })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{candidates.filter((m) => m.role === "owner" || m.role === "manager" || m.role === "employee").map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid gap-1 sm:grid-cols-2">
            {candidates.map((m) => (
              <label key={m.id} className="flex items-center justify-between gap-2 rounded-md p-2 hover:bg-muted/50">
                <span className="flex items-center gap-2.5"><Checkbox checked={memberIds.includes(m.id)} onCheckedChange={(v) => dispatch({ type: "patch", patch: { memberIds: v ? [...memberIds, m.id] : memberIds.filter((y) => y !== m.id) } })} /><MemberName id={m.id} sub={m.title} /></span>
                <RoleBadge role={m.role} />
              </label>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Milestones" action={<Button variant="outline" size="sm" onClick={() => dispatch({ type: "ms/add" })}><PlusIcon className="h-3.5 w-3.5" />Add milestone</Button>}>
          {ms.length === 0 ? <p className="text-sm text-muted-foreground">No milestones yet. Add them now or later from the project timeline.</p> : (
            <ul className="space-y-2">
              {ms.map((m, i) => (
                <li key={m.id ?? `new-${i}`} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <FlagIcon className="hidden h-4 w-4 text-brand-purple sm:block" />
                  <Input value={m.title} onChange={(e) => dispatch({ type: "ms/update", index: i, patch: { title: e.target.value } })} placeholder="Milestone title" aria-label="Milestone title" />
                  <DatePicker className="sm:w-44" value={m.due} onChange={(v) => dispatch({ type: "ms/update", index: i, patch: { due: v } })} aria-label="Milestone due date" placeholder="Due date" clearable />
                  {m.id && (
                    <Select value={m.status} onValueChange={(v) => dispatch({ type: "ms/update", index: i, patch: { status: v as MilestoneStatus } })}>
                      <SelectTrigger className="sm:w-36" aria-label="Milestone status"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="upcoming">Upcoming</SelectItem>
                        <SelectItem value="in-progress">In progress</SelectItem>
                        <SelectItem value="at-risk">At risk</SelectItem>
                        <SelectItem value="overdue">Overdue</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                  <Button variant="ghost" size="icon" onClick={() => dispatch({ type: "ms/remove", index: i })} aria-label="Remove milestone"><Trash2Icon className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Permissions & visibility">
          <RadioGroup value={visibility} onValueChange={(v) => dispatch({ type: "patch", patch: { visibility: v } })} className="gap-2">
            {[
              { v: "workspace", l: "Workspace", d: "Everyone in the workspace can view; only members can edit." },
              { v: "members", l: "Project members", d: "Only added members, admins and managers can see this project." },
              { v: "private", l: "Private", d: "Only the owner and explicitly invited members." },
            ].map((o) => (
              <label key={o.v} className="flex items-start gap-3 rounded-md border p-3 text-sm has-[:checked]:border-primary">
                <RadioGroupItem value={o.v} className="mt-0.5" />
                <span><span className="font-medium">{o.l}</span><span className="block text-xs text-muted-foreground">{o.d}</span></span>
              </label>
            ))}
          </RadioGroup>
        </SectionCard>
        <div className="flex justify-end gap-2 pb-6">
          <Button variant="outline" asChild><Link to={editing && project ? `/app/projects/${project.id}` : "/app/projects"}>Cancel</Link></Button>
          <Button onClick={() => void submit()} disabled={submitting}>{editing ? "Save changes" : "Create project"}</Button>
        </div>
      </div>
    </div>
  );
}
