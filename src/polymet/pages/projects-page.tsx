import { useMemo, useReducer } from "react";
import { Link } from "react-router-dom";
import { AlertTriangleIcon, ChevronLeftIcon, ChevronRightIcon, FolderKanbanIcon, LayoutGridIcon, ListIcon, PlusIcon, SearchIcon, LayoutTemplateIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AvatarStack, EmptyState, MemberName, PageHeader, PriorityBadge, ProgressBar, ProjectStatusBadge } from "@/polymet/components/shared";
import { DueText } from "@/polymet/components/task-views";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtShort } from "@/polymet/lib/dates";
import { cn } from "@/lib/utils";
import type { ProjectStatus } from "@/polymet/lib/types";

const PAGE = 6;

interface ProjectsState {
  q: string;
  status: "all" | ProjectStatus;
  view: "grid" | "table";
  sort: string;
  page: number;
}
type ProjectsAction =
  | { type: "patch"; patch: Partial<ProjectsState> }
  | { type: "setStatus"; value: ProjectsState["status"] }
  | { type: "setQuery"; value: string }
  | { type: "page"; delta: number };
const projectsReducer = (state: ProjectsState, action: ProjectsAction): ProjectsState => {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
    case "setStatus": return { ...state, status: action.value, page: 0 };
    case "setQuery": return { ...state, q: action.value, page: 0 };
    case "page": return { ...state, page: state.page + action.delta };
  }
};

export function ProjectsPage() {
  const { visibleProjects, visibleTasks, can, workspace } = useWorkspace();
  const [state, dispatch] = useReducer(projectsReducer, {
    q: "",
    status: "all",
    view: "grid",
    sort: "due",
    page: 0,
  });
  const { q, status, view, sort, page } = state;
  const setSort = (value: string) => dispatch({ type: "patch", patch: { sort: value } });
  const setView = (value: "grid" | "table") => dispatch({ type: "patch", patch: { view: value } });

  const filtered = useMemo(() => {
    const list = visibleProjects
      .filter((p) => (status === "all" ? p.status !== "archived" : p.status === status))
      .filter((p) => !q || `${p.name} ${p.key} ${p.description}`.toLowerCase().includes(q.toLowerCase()));
    return [...list].sort((a, b) => (sort === "due" ? a.due.localeCompare(b.due) : sort === "progress" ? b.progress - a.progress : a.name.localeCompare(b.name)));
  }, [visibleProjects, status, q, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const shown = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const counts = (s: ProjectStatus) => visibleProjects.filter((p) => p.status === s).length;
  const openTasks = (id: string) => visibleTasks.filter((t) => t.projectId === id && t.status !== "completed").length;

  return (
    <div>
      <PageHeader
        title="Projects"
        description={`Projects in ${workspace.name} that you have access to.`}
        actions={can("projects.create") && (
          <>
            <Button variant="outline" asChild><Link to="/app/settings/templates"><LayoutTemplateIcon className="h-4 w-4" />Templates</Link></Button>
            <Button asChild><Link to="/app/projects/new"><PlusIcon className="h-4 w-4" />Create project</Link></Button>
          </>
        )}
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={status} onValueChange={(v) => dispatch({ type: "setStatus", value: v as typeof status })}>
          <TabsList className="h-9 max-w-full justify-start overflow-x-auto">
            <TabsTrigger value="all">All open</TabsTrigger>
            <TabsTrigger value="active">Active <span className="ml-1 text-muted-foreground">{counts("active")}</span></TabsTrigger>
            <TabsTrigger value="planning">Planning <span className="ml-1 text-muted-foreground">{counts("planning")}</span></TabsTrigger>
            <TabsTrigger value="completed">Completed <span className="ml-1 text-muted-foreground">{counts("completed")}</span></TabsTrigger>
            <TabsTrigger value="archived">Archived <span className="ml-1 text-muted-foreground">{counts("archived")}</span></TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <SearchIcon className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={q} onChange={(e) => dispatch({ type: "setQuery", value: e.target.value })} placeholder="Search projects" className="h-9 pl-8" aria-label="Search projects" />
          </div>
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="h-9 w-40" aria-label="Sort projects"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="due">Sort: Deadline</SelectItem>
              <SelectItem value="progress">Sort: Progress</SelectItem>
              <SelectItem value="name">Sort: Name</SelectItem>
            </SelectContent>
          </Select>
          <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as typeof view)} className="rounded-md border p-0.5" aria-label="View">
            <ToggleGroupItem value="grid" size="sm" aria-label="Grid view"><LayoutGridIcon className="h-4 w-4" /></ToggleGroupItem>
            <ToggleGroupItem value="table" size="sm" aria-label="Table view"><ListIcon className="h-4 w-4" /></ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={FolderKanbanIcon} title={visibleProjects.length ? "No projects match" : "No projects yet"} description={visibleProjects.length ? "Try a different search or status." : can("projects.create") ? "Create the first project for this workspace." : "You'll see projects once a manager adds you."} action={can("projects.create") && !visibleProjects.length ? <Button asChild><Link to="/app/projects/new">Create project</Link></Button> : undefined} />
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <Link key={p.id} to={`/app/projects/${p.id}`} className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Card className="h-full shadow-xs transition hover:border-primary/40 hover:shadow-sm">
                <CardContent className="flex h-full flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className={cn("flex h-8 w-8 items-center justify-center rounded-md text-[11px] font-bold text-white", p.color)}>{p.key}</span>
                    <ProjectStatusBadge status={p.status} />
                  </div>
                  <h3 className="mt-3 font-semibold leading-snug">{p.name}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.description}</p>
                  <div className="mt-auto space-y-3 pt-4">
                    <div className="flex items-center gap-2"><ProgressBar value={p.progress} /><span className="text-xs tabular-nums text-muted-foreground">{p.progress}%</span></div>
                    {p.blockers.length > 0 && p.status === "active" && <p className="flex items-center gap-1 truncate text-xs text-amber-800 dark:text-amber-300"><AlertTriangleIcon className="h-3 w-3 shrink-0" />{p.blockers.length} blocker</p>}
                    <div className="flex items-center justify-between">
                      <AvatarStack ids={p.memberIds} />
                      <div className="text-right">
                        <p className="text-[11px] text-muted-foreground">{openTasks(p.id)} open tasks</p>
                        {p.status === "completed" || p.status === "archived" ? <p className="text-xs text-muted-foreground">Ended {fmtShort(p.due)}</p> : <DueText iso={p.due} />}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="min-w-[220px]">Project</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Members</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead className="min-w-[140px]">Progress</TableHead>
                <TableHead>Deadline</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((p) => (
                <TableRow key={p.id}>
                  <TableCell><Link to={`/app/projects/${p.id}`} className="font-medium hover:text-primary">{p.name}</Link><p className="text-xs text-muted-foreground">{p.key}</p></TableCell>
                  <TableCell><MemberName id={p.ownerId} /></TableCell>
                  <TableCell><AvatarStack ids={p.memberIds} max={3} size="xs" /></TableCell>
                  <TableCell><ProjectStatusBadge status={p.status} /></TableCell>
                  <TableCell><PriorityBadge priority={p.priority} /></TableCell>
                  <TableCell><div className="flex items-center gap-2"><ProgressBar value={p.progress} /><span className="text-xs tabular-nums">{p.progress}%</span></div></TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{fmtShort(p.due)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {filtered.length > PAGE && (
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>Showing {page * PAGE + 1}–{Math.min(filtered.length, (page + 1) * PAGE)} of {filtered.length}</span>
          <div className="flex gap-1">
            <Button variant="outline" size="icon" className="h-8 w-8" disabled={page === 0} onClick={() => dispatch({ type: "page", delta: -1 })} aria-label="Previous page"><ChevronLeftIcon className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" className="h-8 w-8" disabled={page >= pages - 1} onClick={() => dispatch({ type: "page", delta: 1 })} aria-label="Next page"><ChevronRightIcon className="h-4 w-4" /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
