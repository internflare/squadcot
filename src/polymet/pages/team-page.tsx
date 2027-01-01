import { useReducer } from "react";
import { Link, useLocation } from "react-router-dom";
import { MailIcon, SearchIcon, UserPlusIcon, UsersRoundIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AvatarStack, EmptyState, MemberName, PageHeader, RoleBadge, StateBadge, UserAvatar } from "@/polymet/components/shared";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { ROLE_SHORT } from "@/polymet/lib/permissions";
import { teams, teamById, memberById } from "@/polymet/data/workspace-data";
import type { Role } from "@/polymet/lib/types";

interface TeamState {
  view: "teams" | "directory";
  q: string;
  role: string;
  team: string;
  status: string;
}
type TeamAction = { type: "patch"; patch: Partial<TeamState> };
const teamReducer = (state: TeamState, action: TeamAction): TeamState => {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
  }
};

export function TeamPage() {
  const { pathname } = useLocation();
  const ws = useWorkspace();
  const [state, dispatch] = useReducer(teamReducer, undefined, () => ({
    view: (pathname.endsWith("/directory") ? "directory" : "teams") as TeamState["view"],
    q: "",
    role: "all",
    team: "all",
    status: "active",
  }));
  const { view, q, role, team, status } = state;
  const setView = (value: string) => dispatch({ type: "patch", patch: { view: value as TeamState["view"] } });
  const setQ = (value: string) => dispatch({ type: "patch", patch: { q: value } });
  const setRole = (value: string) => dispatch({ type: "patch", patch: { role: value } });
  const setTeam = (value: string) => dispatch({ type: "patch", patch: { team: value } });
  const setStatus = (value: string) => dispatch({ type: "patch", patch: { status: value } });

  const people = ws.visibleMembers
    .filter((m) => status === "all" || m.status === status)
    .filter((m) => role === "all" || m.role === role)
    .filter((m) => team === "all" || m.teamId === team)
    .filter((m) => !q || `${m.name} ${m.title} ${m.email}`.toLowerCase().includes(q.toLowerCase()));
  const visibleTeams = teams.filter((t) => ws.visibleMembers.some((m) => m.teamId === t.id));

  return (
    <div>
      <PageHeader
        title={view === "teams" ? "Team" : "Team directory"}
        description="People you work with. Details shown depend on your role and relationship."
        actions={ws.can("members.invite") && <Button asChild><Link to="/app/settings/members?invite=1"><UserPlusIcon className="h-4 w-4" />Invite member</Link></Button>}
      />
      <Tabs value={view} onValueChange={setView} className="mb-4">
        <TabsList className="h-9 max-w-full justify-start overflow-x-auto"><TabsTrigger value="teams">Teams & departments</TabsTrigger>{ws.can("members.viewAll") && <TabsTrigger value="directory">Directory</TabsTrigger>}</TabsList>
      </Tabs>

      {view === "teams" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleTeams.map((t) => {
            const ms = ws.visibleMembers.filter((m) => m.teamId === t.id && m.status !== "removed");
            return (
              <Card key={t.id} className="shadow-xs">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between"><div><h3 className="font-semibold">{t.name}</h3><p className="text-sm text-muted-foreground">{t.description}</p></div><UsersRoundIcon className="h-5 w-5 text-brand-purple" /></div>
                  <div className="mt-3 text-xs text-muted-foreground">Lead</div>
                  <Link to={`/app/people/${t.leadId}`} className="mt-1 inline-flex hover:text-primary"><MemberName id={t.leadId} sub={memberById(t.leadId)?.title} /></Link>
                  <div className="mt-4 flex items-center justify-between"><AvatarStack ids={ms.map((m) => m.id)} max={6} /><span className="text-xs text-muted-foreground">{ms.length} members</span></div>
                  <ul className="mt-3 space-y-1.5 border-t pt-3">
                    {ms.slice(0, 5).map((m) => <li key={m.id}><Link to={`/app/people/${m.id}`} className="flex items-center justify-between gap-2 rounded p-1 hover:bg-muted/50"><MemberName id={m.id} sub={m.title} /><span className="flex items-center gap-1.5">{m.status !== "active" && <StateBadge state={m.status} />}<RoleBadge role={m.role} /></span></Link></li>)}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <div className="relative w-full sm:w-64"><SearchIcon className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" className="h-9 pl-8" aria-label="Search people" /></div>
            <Select value={role} onValueChange={setRole}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-40" aria-label="Role"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All roles</SelectItem>{(Object.keys(ROLE_SHORT) as Role[]).map((r) => <SelectItem key={r} value={r}>{ROLE_SHORT[r]}</SelectItem>)}</SelectContent></Select>
            <Select value={team} onValueChange={setTeam}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-44" aria-label="Team"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All teams</SelectItem>{teams.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select>
            <Select value={status} onValueChange={setStatus}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-40" aria-label="Status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="pending">Pending access</SelectItem><SelectItem value="offboarding">Offboarding</SelectItem>{ws.can("members.manage") && <SelectItem value="removed">Former members</SelectItem>}<SelectItem value="all">All statuses</SelectItem></SelectContent></Select>
          </div>
          {people.length === 0 ? <EmptyState title="No people match" /> : (
            <div className="overflow-x-auto rounded-lg border bg-card">
              <Table>
                <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="min-w-[220px]">Name</TableHead><TableHead>Role</TableHead><TableHead>Team</TableHead><TableHead>Location</TableHead><TableHead>Supervisor / manager</TableHead><TableHead>Status</TableHead><TableHead className="w-10"><span className="sr-only">Contact</span></TableHead></TableRow></TableHeader>
                <TableBody>
                  {people.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell><Link to={`/app/people/${m.id}`} className="flex items-center gap-2.5 hover:text-primary"><UserAvatar memberId={m.id} size="md" showStatus /><span><span className="block text-sm font-medium">{m.name}</span><span className="block text-xs text-muted-foreground">{m.title}</span></span></Link></TableCell>
                      <TableCell><RoleBadge role={m.role} /></TableCell>
                      <TableCell className="text-sm">{teamById(m.teamId)?.name}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{m.location} · {m.timezone}</TableCell>
                      <TableCell className="text-xs">{m.supervisorId ? <span>{memberById(m.supervisorId)?.name} <span className="text-muted-foreground">(ext.)</span></span> : memberById(m.managerId)?.name ?? "—"}</TableCell>
                      <TableCell><StateBadge state={m.status} /></TableCell>
                      <TableCell><Button variant="ghost" size="icon" className="h-8 w-8" asChild><Link to="/app/inbox?compose=1" aria-label={`Message ${m.name}`}><MailIcon className="h-4 w-4" /></Link></Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
