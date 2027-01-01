import { Link, useLocation } from "react-router-dom";
import {
  BarChart3Icon, BookOpenIcon, CalendarDaysIcon, CheckIcon, ChevronsUpDownIcon, ClipboardCheckIcon,
  FileTextIcon, FolderKanbanIcon, GaugeIcon, GraduationCapIcon, HandshakeIcon, HistoryIcon, InboxIcon,
  LayoutDashboardIcon, LayoutTemplateIcon, BellRingIcon, CalendarClockIcon, ListChecksIcon, RocketIcon,
  SettingsIcon, ShieldCheckIcon, UsersRoundIcon, WalletIcon, ContactIcon, type LucideIcon,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import type { Permission } from "@/polymet/lib/permissions";
import { ProgressBar } from "@/polymet/components/shared";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  any?: Permission[];
  hideFor?: string[];
  badge?: "inbox" | "tasks" | "reviews";
  exact?: boolean;
}

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Workspace",
    items: [
      { label: "Overview", href: "/app", icon: LayoutDashboardIcon, exact: true },
      { label: "Inbox & messages", href: "/app/inbox", icon: InboxIcon, badge: "inbox" },
      { label: "Projects", href: "/app/projects", icon: FolderKanbanIcon, hideFor: ["supervisor"] },
      { label: "My tasks", href: "/app/tasks", icon: ListChecksIcon, badge: "tasks" },
      { label: "Reviews & approvals", href: "/app/reviews", icon: ClipboardCheckIcon, badge: "reviews" },
      { label: "Calendar", href: "/app/calendar", icon: CalendarDaysIcon },
      { label: "Team", href: "/app/team", icon: UsersRoundIcon, hideFor: ["supervisor"], exact: true },
    ],
  },
  {
    group: "People & development",
    items: [
      { label: "Team directory", href: "/app/team/directory", icon: ContactIcon, any: ["members.viewAll"] },
      { label: "Onboarding", href: "/app/onboarding", icon: RocketIcon, hideFor: ["supervisor"] },
      { label: "Reports", href: "/app/reports", icon: FileTextIcon },
      { label: "Performance", href: "/app/performance", icon: GaugeIcon, hideFor: ["collaborator"] },
      { label: "Supervisor reviews", href: "/app/supervisor", icon: GraduationCapIcon, any: ["supervisor.area"] },
      { label: "Compensation", href: "/app/compensation", icon: WalletIcon, any: ["compensation.viewAll", "compensation.viewOwn"] },
    ],
  },
  {
    group: "Company knowledge",
    items: [
      { label: "Knowledge base", href: "/app/knowledge", icon: BookOpenIcon, any: ["knowledge.view"], exact: true },
      { label: "Documents & resources", href: "/app/knowledge/documents", icon: FileTextIcon, any: ["knowledge.view"] },
      { label: "Decisions & history", href: "/app/knowledge/decisions", icon: HistoryIcon, any: ["knowledge.view"] },
      { label: "Handover centre", href: "/app/handover", icon: HandshakeIcon, any: ["handover.view"] },
    ],
  },
  {
    group: "Administration",
    items: [
      { label: "Workspace settings", href: "/app/settings", icon: SettingsIcon, any: ["workspace.settings"], exact: true },
      { label: "Members & permissions", href: "/app/settings/members", icon: ShieldCheckIcon, any: ["workspace.settings", "members.invite"] },
      { label: "Reporting schedules", href: "/app/settings/reporting", icon: CalendarClockIcon, any: ["reports.configure"] },
      { label: "Project templates", href: "/app/settings/templates", icon: LayoutTemplateIcon, any: ["templates.manage"] },
      { label: "Notification preferences", href: "/app/settings/notifications", icon: BellRingIcon },
    ],
  },
];

export function AppSidebar() {
  const ws = useWorkspace();
  const { pathname } = useLocation();
  const { setOpenMobile } = useSidebar();

  const badges = {
    inbox: ws.visibleConversations.reduce((n, c) => n + c.unread, 0),
    tasks: ws.visibleTasks.filter((t) => t.assigneeId === ws.meId && t.status !== "completed" && !t.archived).length,
    reviews: ws.visibleTasks.filter((t) => (ws.can("tasks.approve") && t.approval === "pending") || (ws.can("work.review") && t.status === "in-review")).length,
  };

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
  const visible = (item: NavItem) => (!item.hideFor || !item.hideFor.includes(ws.role)) && (!item.any || item.any.some((p) => ws.can(p)));

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-3 p-3">
        <Link to="/app" className="flex items-center gap-2 px-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden><path d="M5 12h4l2-5 2 10 2-5h4" /></svg>
          </span>
          <span className="leading-tight group-data-[collapsible=icon]:hidden">
            <span className="block text-sm font-semibold tracking-tight">SquadCot</span>
            <span className="block text-[10px] text-muted-foreground">by internflare</span>
          </span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="border bg-background shadow-xs data-[state=open]:bg-sidebar-accent" aria-label="Switch workspace">
              <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white", ws.workspace.color)}>{ws.workspace.initials}</span>
              <span className="min-w-0 flex-1 text-left leading-tight">
                <span className="block truncate text-sm font-medium">{ws.workspace.company}</span>
                <span className="block truncate text-xs text-muted-foreground">{ws.workspace.name}</span>
              </span>
              <ChevronsUpDownIcon className="ml-auto h-4 w-4 text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Your workspaces</DropdownMenuLabel>
            {ws.myWorkspaces.map((w) => (
              <DropdownMenuItem key={w.id} onSelect={() => actions.setWorkspace(w.id)} className="gap-2">
                <span className={cn("flex h-6 w-6 items-center justify-center rounded text-[10px] font-bold text-white", w.color)}>{w.initials}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{w.company}</span>
                  <span className="block truncate text-xs text-muted-foreground">{w.name}</span>
                </span>
                {w.id === ws.workspaceId && <CheckIcon className="h-4 w-4 text-primary" />}
              </DropdownMenuItem>
            ))}
            {ws.can("workspace.settings") && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild><Link to="/app/setup">Workspace setup checklist</Link></DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarHeader>

      <SidebarContent>
        {NAV.map((g) => {
          const items = g.items.filter(visible);
          if (!items.length) return null;
          return (
            <SidebarGroup key={g.group} className="py-1">
              <SidebarGroupLabel className="text-[11px] uppercase tracking-wider">{g.group}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => {
                    const active = isActive(item);
                    const count = item.badge ? badges[item.badge] : 0;
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          tooltip={item.label}
                          className={cn(active && "relative font-medium before:absolute before:-left-2 before:top-1.5 before:h-5 before:w-[3px] before:rounded-r before:bg-primary")}
                        >
                          <Link to={item.href} onClick={() => setOpenMobile(false)}>
                            <item.icon className={cn(active && "text-primary")} />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                        {count > 0 && <SidebarMenuBadge className="rounded-full bg-primary/15 px-1.5 text-[10px] text-sidebar-accent-foreground">{count}</SidebarMenuBadge>}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      <SidebarFooter className="p-3 group-data-[collapsible=icon]:hidden">
        {ws.role === "intern" && ws.me.onboardingProgress !== undefined && ws.me.onboardingProgress < 100 && (
          <Link to="/app/onboarding" className="rounded-lg border bg-background p-3 text-xs shadow-xs hover:border-primary/40">
            <div className="mb-1.5 flex justify-between font-medium"><span>Onboarding</span><span className="tabular-nums">{ws.me.onboardingProgress}%</span></div>
            <ProgressBar value={ws.me.onboardingProgress} />
          </Link>
        )}
        <div className="flex items-center gap-2 rounded-md px-1 text-[11px] text-muted-foreground">
          <BarChart3Icon className="h-3.5 w-3.5" /> {ws.workspace.plan}
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
