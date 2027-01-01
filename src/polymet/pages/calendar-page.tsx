import { useMemo, useReducer } from "react";
import { Link } from "react-router-dom";
import { addDays, addMonths, addWeeks, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { ChevronLeftIcon, ChevronRightIcon, GlobeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { EmptyState, PageHeader } from "@/polymet/components/shared";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { TIMEZONE } from "@/polymet/lib/dates";
import { milestones } from "@/polymet/data/projects-data";
import { extraEvents } from "@/polymet/data/misc-data";
import { memberById } from "@/polymet/data/workspace-data";
import type { CalendarEvent } from "@/polymet/lib/types";

const TYPE: Record<CalendarEvent["type"], { label: string; cls: string; dot: string }> = {
  task: { label: "Task due", cls: "border-l-primary bg-orange-50 text-orange-950 dark:bg-orange-950/40 dark:text-orange-100", dot: "bg-primary" },
  milestone: { label: "Milestone", cls: "border-l-brand-purple bg-violet-50 text-violet-950 dark:bg-violet-950/40 dark:text-violet-100", dot: "bg-brand-purple" },
  report: { label: "Report deadline", cls: "border-l-sky-500 bg-sky-50 text-sky-950 dark:bg-sky-950/40 dark:text-sky-100", dot: "bg-sky-500" },
  review: { label: "Review", cls: "border-l-amber-500 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100", dot: "bg-amber-500" },
  meeting: { label: "Meeting", cls: "border-l-stone-500 bg-stone-100 text-stone-900 dark:bg-stone-800 dark:text-stone-100", dot: "bg-stone-500" },
  "check-in": { label: "Check-in", cls: "border-l-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100", dot: "bg-emerald-500" },
};

interface CalendarState {
  view: "month" | "week" | "agenda";
  cursor: Date;
  type: string;
  project: string;
  member: string;
}
type CalendarAction =
  | { type: "patch"; patch: Partial<CalendarState> }
  | { type: "step"; n: number }
  | { type: "today" };
const calendarReducer = (state: CalendarState, action: CalendarAction): CalendarState => {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
    case "step": return { ...state, cursor: state.view === "month" ? addMonths(state.cursor, action.n) : addWeeks(state.cursor, action.n) };
    case "today": return { ...state, cursor: new Date() };
  }
};

export function CalendarPage() {
  const ws = useWorkspace();
  const [state, dispatch] = useReducer(calendarReducer, {
    view: "month",
    cursor: new Date(),
    type: "all",
    project: "all",
    member: "all",
  });
  const { view, cursor, type, project, member } = state;
  const setView = (value: CalendarState["view"]) => dispatch({ type: "patch", patch: { view: value } });
  const setType = (value: string) => dispatch({ type: "patch", patch: { type: value } });
  const setProject = (value: string) => dispatch({ type: "patch", patch: { project: value } });
  const setMember = (value: string) => dispatch({ type: "patch", patch: { member: value } });

  const events = useMemo<CalendarEvent[]>(() => {
    const pIds = new Set(ws.visibleProjects.map((p) => p.id));
    const list: CalendarEvent[] = [
      ...ws.visibleTasks.filter((t) => !t.archived && t.approval !== "pending").map((t) => ({ id: t.id, title: `${t.key} ${t.title}`, date: t.due, time: format(parseISO(t.due), "HH:mm"), allDay: false, type: "task" as const, projectId: t.projectId, memberIds: [t.assigneeId], href: `/app/tasks/${t.id}` })),
      ...milestones.filter((m) => pIds.has(m.projectId)).map((m) => ({ id: m.id, title: m.title, date: m.due, allDay: true, type: "milestone" as const, projectId: m.projectId, memberIds: [m.ownerId], href: `/app/projects/${m.projectId}?tab=milestones` })),
      ...ws.reports.filter((r) => ["due", "draft", "overdue"].includes(r.status) && (ws.can("reports.viewAll") || r.authorId === ws.meId || ws.assignedInternIds.includes(r.authorId))).map((r) => ({ id: r.id, title: `${r.periodLabel} report — ${memberById(r.authorId)?.name}`, date: r.due, time: format(parseISO(r.due), "HH:mm"), allDay: false, type: "report" as const, memberIds: [r.authorId], href: "/app/reports" })),
      ...extraEvents.filter((e) => e.memberIds.includes(ws.meId) || ws.can("members.viewAll")),
    ];
    return list
      .filter((e) => type === "all" || e.type === type)
      .filter((e) => project === "all" || e.projectId === project)
      .filter((e) => member === "all" || e.memberIds.includes(member));
  }, [ws.visibleTasks, ws.visibleProjects, ws.reports, type, project, member, ws]);

  const dayEvents = (d: Date) => events.filter((e) => isSameDay(parseISO(e.date), d)).sort((a, b) => Number(b.allDay) - Number(a.allDay) || (a.time ?? "").localeCompare(b.time ?? ""));
  const step = (n: number) => dispatch({ type: "step", n });

  const monthDays = (() => {
    const s = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    const e = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    const out: Date[] = [];
    for (let d = s; d <= e; d = addDays(d, 1)) out.push(d);
    return out;
  })();
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(cursor, { weekStartsOn: 1 }), i));
  const agenda = Array.from({ length: 21 }, (_, i) => addDays(new Date(), i)).filter((d) => dayEvents(d).length);

  const Pill = ({ e }: { e: CalendarEvent }) => (
    <Link to={e.href ?? "/app/calendar"} className={cn("block truncate rounded-sm border-l-2 px-1.5 py-0.5 text-[11px] hover:opacity-80", TYPE[e.type].cls)} title={`${TYPE[e.type].label}: ${e.title}`}>
      {e.allDay ? <span className="font-semibold">All day · </span> : e.time ? <span className="tabular-nums">{e.time} </span> : null}{e.title}
    </Link>
  );

  return (
    <div>
      <PageHeader title="Calendar" description="Task deadlines, milestones, report due dates, reviews and check-ins." />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => step(-1)} aria-label="Previous"><ChevronLeftIcon className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" className="h-9" onClick={() => dispatch({ type: "today" })}>Today</Button>
          <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => step(1)} aria-label="Next"><ChevronRightIcon className="h-4 w-4" /></Button>
          <h2 className="ml-2 text-base font-semibold" aria-live="polite">{view === "week" ? `${format(weekDays[0], "d MMM")} – ${format(weekDays[6], "d MMM yyyy")}` : view === "agenda" ? "Next 3 weeks" : format(cursor, "MMMM yyyy")}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={type} onValueChange={setType}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-40" aria-label="Event type"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All event types</SelectItem>{Object.entries(TYPE).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent></Select>
          {ws.visibleProjects.length > 0 && <Select value={project} onValueChange={setProject}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-44" aria-label="Project"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All projects</SelectItem>{ws.visibleProjects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>}
          <Select value={member} onValueChange={setMember}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-44" aria-label="Team member"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Everyone</SelectItem>{ws.visibleMembers.filter((m) => m.status === "active").map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent></Select>
          <Tabs value={view} onValueChange={(v) => setView(v as typeof view)} className="w-full sm:w-auto"><TabsList className="grid h-9 w-full grid-cols-3 sm:inline-flex sm:w-auto"><TabsTrigger value="month">Month</TabsTrigger><TabsTrigger value="week">Week</TabsTrigger><TabsTrigger value="agenda">Agenda</TabsTrigger></TabsList></Tabs>
        </div>
      </div>

      {view === "month" && (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <div className="grid min-w-[720px] grid-cols-7 border-b text-xs font-medium text-muted-foreground">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="px-2 py-2">{d}</div>)}</div>
          <div className="grid min-w-[720px] grid-cols-7">
            {monthDays.map((d) => {
              const evs = dayEvents(d);
              return (
                <div key={d.toISOString()} className={cn("min-h-[108px] border-b border-r p-1.5 [&:nth-child(7n)]:border-r-0", !isSameMonth(d, cursor) && "bg-muted/30 text-muted-foreground")}>
                  <div className={cn("mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs", isToday(d) && "bg-primary font-semibold text-primary-foreground")}>{format(d, "d")}</div>
                  <div className="space-y-0.5">{evs.slice(0, 3).map((e) => <Pill key={e.id} e={e} />)}{evs.length > 3 && <p className="px-1 text-[11px] text-muted-foreground">+{evs.length - 3} more</p>}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === "week" && (
        <div className="grid gap-2 md:grid-cols-7">
          {weekDays.map((d) => (
            <div key={d.toISOString()} className={cn("min-h-[220px] rounded-lg border bg-card p-2", isToday(d) && "border-primary/60")}>
              <p className={cn("mb-2 text-xs font-semibold", isToday(d) && "text-primary")}>{format(d, "EEE d")}</p>
              <div className="space-y-1">{dayEvents(d).map((e) => <Pill key={e.id} e={e} />)}{!dayEvents(d).length && <p className="text-[11px] text-muted-foreground">—</p>}</div>
            </div>
          ))}
        </div>
      )}

      {view === "agenda" && (agenda.length === 0 ? <EmptyState title="Nothing scheduled" description="No events match these filters in the next three weeks." /> : (
        <div className="space-y-4">
          {agenda.map((d) => (
            <div key={d.toISOString()} className="grid gap-2 sm:grid-cols-[140px_1fr]">
              <p className={cn("text-sm font-semibold", isToday(d) && "text-primary")}>{isToday(d) ? "Today" : format(d, "EEEE d MMM")}</p>
              <ul className="space-y-1.5">
                {dayEvents(d).map((e) => (
                  <li key={e.id}>
                    <Link to={e.href ?? "/app/calendar"} className="flex items-center gap-3 rounded-md border bg-card px-3 py-2 hover:border-primary/40">
                      <span className={cn("h-2 w-2 shrink-0 rounded-full", TYPE[e.type].dot)} />
                      <span className="w-20 shrink-0 text-xs tabular-nums text-muted-foreground">{e.allDay ? "All day" : `${e.time}${e.endTime ? `–${e.endTime}` : ""}`}</span>
                      <span className="min-w-0 flex-1 truncate text-sm">{e.title}</span>
                      <span className="hidden text-xs text-muted-foreground sm:inline">{TYPE[e.type].label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}

      <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
        {Object.values(TYPE).map((t) => <span key={t.label} className="flex items-center gap-1"><span className={cn("h-2 w-2 rounded-full", t.dot)} />{t.label}</span>)}
        <span className="ml-auto flex items-center gap-1"><GlobeIcon className="h-3 w-3" />Times in {TIMEZONE}. Interviews appear only when supplied by internflareJobs.</span>
      </div>
    </div>
  );
}
