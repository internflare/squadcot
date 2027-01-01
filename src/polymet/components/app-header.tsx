import { Fragment, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  BookOpenIcon, CircleHelpIcon, FileTextIcon, FolderPlusIcon, KeyboardIcon, LifeBuoyIcon, ListPlusIcon,
  LogOutIcon, MessageSquarePlusIcon, MoonIcon, PlusIcon, SunIcon, UserIcon, UserPlusIcon, UsersRoundIcon,
} from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { GlobalSearch } from "@/polymet/components/global-search";
import { NotificationCenter } from "@/polymet/components/notification-center";
import { TaskFormSheet } from "@/polymet/components/task-form-sheet";
import { RoleBadge, UserAvatar } from "@/polymet/components/shared";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { projects } from "@/polymet/data/projects-data";
import { memberById } from "@/polymet/data/workspace-data";
import { handovers } from "@/polymet/data/knowledge-data";
import { seedTasks } from "@/polymet/data/tasks-data";

const LABELS: Record<string, string> = {
  inbox: "Inbox & messages", projects: "Projects", tasks: "Tasks", reviews: "Reviews & approvals", calendar: "Calendar",
  team: "Team", directory: "Directory", people: "People", onboarding: "Onboarding", reports: "Reports", performance: "Performance",
  supervisor: "Supervisor", interns: "Interns", knowledge: "Knowledge base", documents: "Documents & resources", decisions: "Decisions & history",
  handover: "Handover centre", settings: "Settings", compensation: "Compensation", setup: "Workspace setup", new: "New",
  members: "Members & permissions", reporting: "Reporting schedules", templates: "Project templates", notifications: "Notifications",
  profile: "Company profile", roles: "Roles", workflow: "Task workflow", security: "Security & access", retention: "Data retention",
  integrations: "Integrations", billing: "Plan & usage", archived: "Archived projects", "pending-access": "Pending access", defaults: "Project defaults",
  "onboarding-rules": "Onboarding rules",
};

function labelFor(seg: string, prev?: string) {
  if (prev === "projects") return projects.find((p) => p.id === seg)?.name ?? seg;
  if (prev === "people" || prev === "interns" || prev === "performance") return memberById(seg)?.name ?? LABELS[seg] ?? seg;
  if (prev === "handover") { const h = handovers.find((x) => x.id === seg); return h ? `${memberById(h.memberId)?.name}` : seg; }
  if (prev === "tasks") return seedTasks.find((t) => t.id === seg)?.key ?? (seg.startsWith("tk-") ? seg.toUpperCase() : LABELS[seg] ?? seg);
  return LABELS[seg] ?? seg;
}

function Breadcrumbs() {
  const { pathname } = useLocation();
  const { workspace } = useWorkspace();
  const segs = pathname.split("/").filter(Boolean).filter((s, i) => !(i === 0 && s === "app"));
  return (
    <Breadcrumb className="hidden min-w-0 flex-1 md:block">
      <BreadcrumbList className="flex-nowrap">
        <BreadcrumbItem className="shrink-0">
          {segs.length ? <BreadcrumbLink asChild><Link to="/app">{workspace.name}</Link></BreadcrumbLink> : <BreadcrumbPage>{workspace.name} · Overview</BreadcrumbPage>}
        </BreadcrumbItem>
        {segs.map((s, i) => {
          const href = `/app/${segs.slice(0, i + 1).join("/")}`;
          const last = i === segs.length - 1;
          const isPeopleRoot = s === "people" || s === "interns";
          const middle = !last && i < segs.length - 2;
          return (
            <Fragment key={href}>
              <BreadcrumbSeparator className={middle ? "hidden xl:block" : undefined} />
              <BreadcrumbItem className={middle ? "hidden min-w-0 xl:inline-flex" : last ? "min-w-[4rem] shrink" : "min-w-0 max-w-[12rem] shrink-[2]"}>
                {last || isPeopleRoot ? <BreadcrumbPage className="block truncate">{labelFor(s, segs[i - 1])}</BreadcrumbPage> : <BreadcrumbLink asChild><Link to={href} className="block truncate">{labelFor(s, segs[i - 1])}</Link></BreadcrumbLink>}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

export function AppHeader() {
  const ws = useWorkspace();
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskKey, setTaskKey] = useState(0);
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));

  const toggleTheme = () => {
    document.documentElement.classList.toggle("dark");
    setDark(document.documentElement.classList.contains("dark"));
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-4">
      <SidebarTrigger className="-ml-1" aria-label="Toggle navigation" />
      <Separator orientation="vertical" className="mr-1 hidden h-5 md:block" />
      <Breadcrumbs />
      <div className="ml-auto flex flex-1 items-center justify-end gap-1.5 md:flex-none">
        <div className="min-w-0 flex-1 md:w-52 md:flex-none lg:w-64 xl:w-80"><GlobalSearch /></div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="h-9 gap-1.5 px-2.5 sm:px-3" aria-label="Quick create">
              <PlusIcon className="h-4 w-4" /><span className="hidden sm:inline">New</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Quick create</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => { setTaskKey((k) => k + 1); setTaskOpen(true); }}><ListPlusIcon />Task</DropdownMenuItem>
            {ws.can("projects.create") && <DropdownMenuItem asChild><Link to="/app/projects/new"><FolderPlusIcon />Project</Link></DropdownMenuItem>}
            <DropdownMenuItem asChild><Link to="/app/inbox?compose=1"><MessageSquarePlusIcon />Message</Link></DropdownMenuItem>
            {ws.can("reports.submit") && <DropdownMenuItem asChild><Link to="/app/reports/new"><FileTextIcon />Report</Link></DropdownMenuItem>}
            {ws.can("members.invite") && <DropdownMenuItem asChild><Link to="/app/settings/members?invite=1"><UserPlusIcon />Invite member</Link></DropdownMenuItem>}
            {ws.can("knowledge.manage") && <DropdownMenuItem asChild><Link to="/app/knowledge/documents?new=1"><BookOpenIcon />Knowledge item</Link></DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>

        <NotificationCenter />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label="Help and support"><CircleHelpIcon className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Help & support</DropdownMenuLabel>
            <DropdownMenuItem asChild><Link to="/"><CircleHelpIcon />About SquadCot</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/app/knowledge"><BookOpenIcon />Guides & documentation</Link></DropdownMenuItem>
            <DropdownMenuItem onSelect={() => toast("Keyboard shortcuts", { description: "⌘K search · ⌘B toggle sidebar" })}><KeyboardIcon />Keyboard shortcuts</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => toast.info("Support request form opens in Internflare Help Centre", { description: "Pending integration with the central Internflare platform." })}><LifeBuoyIcon />Contact Internflare support</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="ml-0.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Profile menu">
              <UserAvatar memberId={ws.meId} size="md" showStatus />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <div className="flex items-center gap-3 p-2">
              <UserAvatar memberId={ws.meId} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{ws.me.name}</p>
                <p className="truncate text-xs text-muted-foreground">{ws.me.email}</p>
                <div className="mt-1"><RoleBadge role={ws.role} /></div>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link to={`/app/people/${ws.meId}`}><UserIcon />My profile</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/app/settings/members"><UsersRoundIcon />Manage members</Link></DropdownMenuItem>
            <DropdownMenuItem onSelect={toggleTheme}>{dark ? <SunIcon /> : <MoonIcon />}{dark ? "Light mode" : "Dark mode"}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => { void actions.signOut().finally(() => { window.location.assign("/login"); }); }}><LogOutIcon />Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <TaskFormSheet key={taskKey} open={taskOpen} onOpenChange={setTaskOpen} />
    </header>
  );
}
