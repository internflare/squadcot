import { useReducer, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { CheckCircle2Icon, PaperclipIcon, SaveIcon, SendIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, PermissionDenied, SectionCard } from "@/polymet/components/shared";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtDate, fmtShort } from "@/polymet/lib/dates";
import type { Report } from "@/polymet/lib/types";

const FIELDS = [
  { key: "completed", label: "Completed work", required: true, hint: "What did you finish this period?" },
  { key: "progress", label: "Progress against objectives", required: true, hint: "How does this move your goals forward?" },
  { key: "inProgress", label: "Work in progress", required: false, hint: "" },
  { key: "blockers", label: "Blockers & challenges", required: true, hint: "Write “None” if nothing is blocking you." },
  { key: "support", label: "Support required", required: false, hint: "" },
  { key: "nextSteps", label: "Next steps", required: true, hint: "" },
] as const;

interface ReportFormState {
  reportId: string;
  values: Record<string, string>;
  taskIds: string[];
  files: string[];
  errors: string[];
  sent: boolean;
}

type ReportFormAction =
  | { type: "patch"; patch: Partial<ReportFormState> }
  | { type: "selectReport"; reportId: string; values: Record<string, string> }
  | { type: "setValue"; key: string; value: string }
  | { type: "toggleTask"; id: string }
  | { type: "addFiles"; names: string[] };

function reportFormReducer(state: ReportFormState, action: ReportFormAction): ReportFormState {
  switch (action.type) {
    case "patch":
      return { ...state, ...action.patch };
    case "selectReport":
      return { ...state, reportId: action.reportId, values: action.values };
    case "setValue":
      return { ...state, values: { ...state.values, [action.key]: action.value } };
    case "toggleTask":
      return { ...state, taskIds: state.taskIds.includes(action.id) ? state.taskIds.filter((y) => y !== action.id) : [...state.taskIds, action.id] };
    case "addFiles":
      return { ...state, files: [...state.files, ...action.names] };
    default:
      return state;
  }
}

export function ReportFormPage() {
  const ws = useWorkspace();
  const [params] = useSearchParams();
  const mine = ws.reports.filter((r) => r.authorId === ws.meId && ["due", "draft", "returned", "overdue"].includes(r.status));
  const [state, dispatch] = useReducer(
    reportFormReducer,
    undefined,
    () => {
      const reportId = params.get("id") ?? mine[0]?.id ?? "new";
      const existing = ws.reports.find((r) => r.id === reportId);
      return {
        reportId,
        values: Object.fromEntries(FIELDS.map((f) => [f.key, (existing?.[f.key as keyof Report] as string) ?? ""])) as Record<string, string>,
        taskIds: existing?.taskIds ?? [],
        files: [],
        errors: [],
        sent: false,
      };
    }
  );
  const { reportId, values, taskIds, files, errors, sent } = state;
  const patch = (p: Partial<ReportFormState>) => dispatch({ type: "patch", patch: p });
  const existing = ws.reports.find((r) => r.id === reportId);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!ws.can("reports.submit")) return <PermissionDenied description="Your role doesn't submit progress reports in this workspace." />;

  const myTasks = ws.visibleTasks.filter((t) => t.assigneeId === ws.meId);
  const lastFeedback = existing?.history.filter((h) => h.note).at(-1);

  const build = (status: Report["status"]): Report => ({
    ...(existing ?? { id: `rp-${Date.now()}`, authorId: ws.meId, frequency: "weekly", periodLabel: "This week", periodStart: new Date().toISOString(), periodEnd: new Date().toISOString(), due: new Date().toISOString(), projectIds: ws.me.projectIds, history: [] }),
    ...values, taskIds, status,
    submittedAt: status === "submitted" ? new Date().toISOString() : existing?.submittedAt,
    reviewerId: ws.me.managerId,
    history: [...(existing?.history ?? []), ...(status === "submitted" ? [{ at: new Date().toISOString(), actorId: ws.meId, action: existing?.status === "returned" ? "resubmitted" : "submitted" }] : [])],
  });

  const submit = () => {
    const missing = FIELDS.filter((f) => f.required && !values[f.key]?.trim()).map((f) => f.key);
    patch({ errors: missing });
    if (missing.length) return toast.error("Complete the required fields");
    actions.upsertReport(build("submitted"));
    patch({ sent: true });
  };

  if (sent) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <CheckCircle2Icon className="mx-auto h-10 w-10 text-emerald-600" />
        <h1 className="mt-3 text-xl font-semibold">Report submitted</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your manager{ws.me.supervisorId ? " and supervisor" : ""} can now review it. You'll be notified about feedback.</p>
        <Button className="mt-5" asChild><Link to="/app/reports">Back to reports</Link></Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Submit report" description="Fields reflect your workspace's reporting configuration." actions={<><Button variant="outline" onClick={() => { actions.upsertReport(build("draft")); toast.success("Draft saved"); }}><SaveIcon className="h-4 w-4" />Save draft</Button><Button onClick={submit}><SendIcon className="h-4 w-4" />Submit</Button></>} />
      <div className="space-y-4">
        <SectionCard title="Reporting period">
          <Select value={reportId} onValueChange={(v) => { const r = ws.reports.find((x) => x.id === v); dispatch({ type: "selectReport", reportId: v, values: Object.fromEntries(FIELDS.map((f) => [f.key, (r?.[f.key as keyof Report] as string) ?? ""])) }); }}>
            <SelectTrigger className="max-w-md" aria-label="Reporting period"><SelectValue /></SelectTrigger>
            <SelectContent>
              {mine.map((r) => <SelectItem key={r.id} value={r.id}><span className="capitalize">{r.frequency}</span> · {r.periodLabel} ({fmtShort(r.periodStart)}–{fmtShort(r.periodEnd)}) — due {fmtDate(r.due, "EEE d MMM")}</SelectItem>)}
              <SelectItem value="new">Ad-hoc report</SelectItem>
            </SelectContent>
          </Select>
          {existing?.status === "returned" && lastFeedback && <p className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"><span className="font-semibold">Changes requested:</span> {lastFeedback.note}</p>}
        </SectionCard>
        <SectionCard title="Your update">
          <div className="space-y-4">
            {FIELDS.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label htmlFor={`r-${f.key}`}>{f.label}{f.required && <span className="text-destructive"> *</span>}</Label>
                <Textarea id={`r-${f.key}`} rows={3} value={values[f.key]} onChange={(e) => dispatch({ type: "setValue", key: f.key, value: e.target.value })} placeholder={f.hint} aria-invalid={errors.includes(f.key)} />
                {errors.includes(f.key) && <p className="text-xs text-destructive">This field is required.</p>}
              </div>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="Relevant tasks & attachments">
          <div className="grid gap-1.5 sm:grid-cols-2">{myTasks.map((t) => <label key={t.id} className="flex items-center gap-2 text-sm"><Checkbox checked={taskIds.includes(t.id)} onCheckedChange={() => dispatch({ type: "toggleTask", id: t.id })} /><span className="truncate">{t.key} · {t.title}</span></label>)}</div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => dispatch({ type: "addFiles", names: Array.from(e.target.files ?? []).map((f) => f.name) })} />
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><PaperclipIcon className="h-3.5 w-3.5" />Attach files</Button>
            {files.map((f) => <span key={f} className="rounded border px-2 py-0.5 text-xs">{f}</span>)}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
