import { useReducer } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarDaysIcon, KanbanSquareIcon, ListIcon, ListPlusIcon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, PRIORITY, TASK_STATUS } from "@/polymet/components/shared";
import { TaskBoard, TaskTable } from "@/polymet/components/task-views";
import { TaskFormSheet } from "@/polymet/components/task-form-sheet";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { daysUntil } from "@/polymet/lib/dates";
import { memberById } from "@/polymet/data/workspace-data";
import type { Priority, TaskStatus } from "@/polymet/lib/types";

interface TasksPageState {
  scope: string;
  view: "list" | "board";
  q: string;
  project: string;
  priority: string;
  status: string;
  assignee: string;
  deadline: string;
  open: boolean;
  k: number;
}

type TasksPageAction =
  | { type: "patch"; patch: Partial<TasksPageState> }
  | { type: "nextForm" };

function tasksPageReducer(state: TasksPageState, action: TasksPageAction): TasksPageState {
  switch (action.type) {
    case "patch":
      return { ...state, ...action.patch };
    case "nextForm":
      return { ...state, k: state.k + 1, open: true };
  }
}

export function TasksPage() {
  const ws = useWorkspace();
  const [params] = useSearchParams();
  const [state, dispatch] = useReducer(tasksPageReducer, {
    scope: ws.role === "supervisor" ? "all" : "mine",
    view: "list" as const,
    q: "",
    project: "all",
    priority: "all",
    status: "all",
    assignee: "all",
    deadline: params.get("filter") === "overdue" ? "overdue" : "all",
    open: false,
    k: 0,
  });
  const { scope, view, q, project, priority, status, assignee, deadline, open, k } = state;
  const patch = (p: Partial<TasksPageState>) => dispatch({ type: "patch", patch: p });
  const setScope = (v: string) => patch({ scope: v });
  const setView = (v: "list" | "board") => patch({ view: v });
  const setQ = (v: string) => patch({ q: v });
  const setProject = (v: string) => patch({ project: v });
  const setPriority = (v: string) => patch({ priority: v });
  const setStatus = (v: string) => patch({ status: v });
  const setAssignee = (v: string) => patch({ assignee: v });
  const setDeadline = (v: string) => patch({ deadline: v });
  const setOpen = (v: boolean) => patch({ open: v });

  const canAll = ws.can("tasks.viewAll") || ws.role === "supervisor";
  const base = ws.visibleTasks;
  const scoped = base.filter((t) => {
    if (scope === "mine") return t.assigneeId === ws.meId && !t.archived && t.status !== "completed";
    if (scope === "created") return t.creatorId === ws.meId && !t.archived;
    if (scope === "approval") return t.approval === "pending";
    if (scope === "review") return t.status === "in-review";
    if (scope === "done") return t.status === "completed" || t.archived;
    return !t.archived && t.status !== "completed";
  });
  const filtered = scoped
    .filter((t) => !q || `${t.key} ${t.title}`.toLowerCase().includes(q.toLowerCase()))
    .filter((t) => project === "all" || t.projectId === project)
    .filter((t) => priority === "all" || t.priority === priority)
    .filter((t) => status === "all" || t.status === status)
    .filter((t) => assignee === "all" || t.assigneeId === assignee)
    .filter((t) => deadline === "all" || (deadline === "overdue" ? daysUntil(t.due) < 0 && t.status !== "completed" : deadline === "week" ? daysUntil(t.due) >= 0 && daysUntil(t.due) <= 7 : daysUntil(t.due) === 0))
    .sort((a, b) => a.due.localeCompare(b.due));

  const assignees = Array.from(new Set(base.map((t) => t.assigneeId)));
  const count = (s: string) => base.filter((t) => (s === "approval" ? t.approval === "pending" : t.status === "in-review")).length;

  return (
    <div>
      <PageHeader
        title={scope === "mine" ? "My tasks" : "Tasks"}
        description={ws.role === "supervisor" ? "Tasks assigned to your interns." : "Track assignments, deadlines and reviews across your projects."}
        actions={<>
          <Button variant="outline" asChild><Link to="/app/calendar"><CalendarDaysIcon className="h-4 w-4" />Calendar view</Link></Button>
          <Button onClick={() => { dispatch({ type: "nextForm" }); }}><ListPlusIcon className="h-4 w-4" />Create task</Button>
        </>}
      />
      <div className="mb-3 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="-mx-1 overflow-x-auto px-1">
          <Tabs value={scope} onValueChange={setScope}>
            <TabsList className="h-9">
              {ws.role !== "supervisor" && <TabsTrigger value="mine">Assigned to me</TabsTrigger>}
              {ws.role !== "supervisor" && <TabsTrigger value="created">Created by me</TabsTrigger>}
              {canAll && <TabsTrigger value="all">All tasks</TabsTrigger>}
              <TabsTrigger value="approval">Awaiting approval <span className="ml-1 text-muted-foreground">{count("approval")}</span></TabsTrigger>
              <TabsTrigger value="review">In review <span className="ml-1 text-muted-foreground">{count("review")}</span></TabsTrigger>
              <TabsTrigger value="done">Completed & archived</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as typeof view)} className="self-start rounded-md border p-0.5" aria-label="View">
          <ToggleGroupItem value="list" size="sm" aria-label="List view"><ListIcon className="h-4 w-4" /><span className="ml-1 text-xs">List</span></ToggleGroupItem>
          <ToggleGroupItem value="board" size="sm" aria-label="Board view"><KanbanSquareIcon className="h-4 w-4" /><span className="ml-1 text-xs">Board</span></ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative w-full sm:w-60"><SearchIcon className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks" className="h-9 pl-8" aria-label="Search tasks" /></div>
        <Select value={project} onValueChange={setProject}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-44" aria-label="Project"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All projects</SelectItem>{ws.visibleProjects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
        <Select value={status} onValueChange={setStatus}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-40" aria-label="Status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any status</SelectItem>{(Object.keys(TASK_STATUS) as TaskStatus[]).map((s) => <SelectItem key={s} value={s}>{TASK_STATUS[s].label}</SelectItem>)}</SelectContent></Select>
        <Select value={priority} onValueChange={setPriority}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-36" aria-label="Priority"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any priority</SelectItem>{(Object.keys(PRIORITY) as Priority[]).map((p) => <SelectItem key={p} value={p}>{PRIORITY[p].label}</SelectItem>)}</SelectContent></Select>
        {scope !== "mine" && <Select value={assignee} onValueChange={setAssignee}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-44" aria-label="Assignee"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Anyone</SelectItem>{assignees.map((id) => <SelectItem key={id} value={id}>{memberById(id)?.name}</SelectItem>)}</SelectContent></Select>}
        <Select value={deadline} onValueChange={setDeadline}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-36" aria-label="Deadline"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any deadline</SelectItem><SelectItem value="today">Due today</SelectItem><SelectItem value="week">Next 7 days</SelectItem><SelectItem value="overdue">Overdue</SelectItem></SelectContent></Select>
      </div>
      {view === "list" ? <TaskTable tasks={filtered} /> : <TaskBoard tasks={filtered} />}
      <TaskFormSheet key={k} open={open} onOpenChange={setOpen} />
    </div>
  );
}
