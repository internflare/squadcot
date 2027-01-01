import type { Invitation, Member, Role, Team, Workspace } from "@/polymet/lib/types";

/**
 * Live workspace data. These arrays are filled from the squadcot-service bootstrap response
 * (see `workspace-store.ts`), mutated in place so every component holding an import stays in
 * sync without re-fetching. The server scopes everything by workspace and membership.
 */
export const workspaces: Workspace[] = [];
export const teams: Team[] = [];
export const members: Member[] = [];
export const invitations: Invitation[] = [];

/** Kept for backwards compatibility with the demo helpers; real roles come from the server. */
export const ROLE_DEMO_USER: Partial<Record<Role, string>> = {};

export function syncWorkspaceData(next: { workspaces?: Workspace[]; teams?: Team[]; members?: Member[]; invitations?: Invitation[] }) {
  if (next.workspaces) { workspaces.length = 0; workspaces.push(...next.workspaces); }
  if (next.teams) { teams.length = 0; teams.push(...next.teams); }
  if (next.members) { members.length = 0; members.push(...next.members); }
  if (next.invitations) { invitations.length = 0; invitations.push(...next.invitations); }
}

export const memberById = (id?: string) => members.find((m) => m.id === id);
export const teamById = (id?: string) => teams.find((t) => t.id === id);
export const activeMembers = () => members.filter((m) => m.status === "active");
