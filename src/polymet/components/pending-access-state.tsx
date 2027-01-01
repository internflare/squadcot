import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2Icon, CircleDashedIcon, HourglassIcon, MailIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { actions, refreshBootstrap, useWorkspace } from "@/polymet/lib/workspace-store";
import { ROLE_LABEL } from "@/polymet/lib/permissions";
import { fmtDate } from "@/polymet/lib/dates";
import type { PendingInvitation } from "@/polymet/lib/types";

const STEPS = [
  { label: "Offer accepted on Internflare", done: true, detail: "Engagement confirmed by your employer" },
  { label: "Company account linked", done: true, detail: "Your Internflare identity is connected" },
  { label: "Respond to your workspace invitation", done: false, detail: "Accept to activate your seat, or decline to release it" },
  { label: "Onboarding materials assigned", done: false, detail: "Released automatically once access is granted" },
];

/**
 * Shown when the signed-in account has no active workspace yet. New hires from Internflare see
 * their pending invitations here and must explicitly accept (which activates their seat with the
 * invited role and team) or decline (which closes the invitation and frees the pending seat).
 */
export function PendingAccessState() {
  const ws = useWorkspace();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const invitations = ws.pendingInvitations ?? [];

  const recheck = async () => {
    setChecking(true);
    try {
      await actions.recheck();
      if (ws.workspaceId) {
        await refreshBootstrap();
        navigate("/app", { replace: true });
      } else {
        toast("Still pending", { description: "No workspace invitation or active access yet." });
      }
    } finally {
      setChecking(false);
    }
  };

  const respond = async (invitation: PendingInvitation, decision: "accept" | "decline") => {
    setBusyId(invitation.id);
    try {
      const ok = await actions.respondToInvitation(invitation.id, decision);
      if (!ok) {
        toast.error(decision === "accept" ? "Could not accept the invitation" : "Could not decline the invitation");
        return;
      }
      if (decision === "decline") {
        toast.success("Invitation declined", { description: `The invitation to ${invitation.workspaceName} was closed and the pending seat released.` });
        return;
      }
      toast.success(`Welcome to ${invitation.workspaceName}`, { description: "Your workspace access is active." });
      navigate("/app", { replace: true });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-10">
      <Card className="shadow-sm">
        <CardContent className="p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300"><HourglassIcon className="h-5 w-5" /></span>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">
            {invitations.length > 0 ? "You've been invited to a workspace" : "Your workspace access is on its way"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {invitations.length > 0
              ? "Review your invitation below. Nothing is activated until you accept — declining releases the seat and closes the invitation."
              : "You're signed in, but your employer hasn't sent you a workspace invitation yet. You'll get an email and an in-app notification as soon as it's sent."}
          </p>

          {invitations.length > 0 && (
            <ul className="mt-6 space-y-3">
              {invitations.map((invitation) => (
                <li key={invitation.id} className="rounded-lg border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{invitation.workspaceName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {invitation.companyName} · {ROLE_LABEL[invitation.role] ?? invitation.role}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Invited by {invitation.invitedByName} · expires {fmtDate(invitation.expiresAt, "d MMM yyyy")}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" disabled={busyId === invitation.id} onClick={() => void respond(invitation, "accept")}>
                      {busyId === invitation.id ? "Working…" : "Accept invitation"}
                    </Button>
                    <Button size="sm" variant="outline" disabled={busyId === invitation.id} onClick={() => void respond(invitation, "decline")}>
                      Decline
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <ol className="mt-6 space-y-3">
            {STEPS.map((s) => (
              <li key={s.label} className="flex gap-3">
                {s.done ? <CheckCircle2Icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Done" /> : <CircleDashedIcon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-label="Pending" />}
                <div>
                  <p className="text-sm font-medium">{s.label}</p>
                  <p className="text-xs text-muted-foreground">{s.detail}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => { void recheck(); }} disabled={checking} variant={invitations.length > 0 ? "outline" : "default"}>
              <RefreshCwIcon className={checking ? "h-4 w-4 animate-spin" : "h-4 w-4"} />Check again
            </Button>
            <Button variant="outline" asChild><a href="mailto:people@northwind.io"><MailIcon className="h-4 w-4" />Contact your employer</a></Button>
            <Button variant="ghost" asChild><Link to="/app/knowledge">Browse public guides</Link></Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
