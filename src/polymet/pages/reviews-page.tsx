import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ClipboardCheckIcon, FileIcon, LinkIcon, MessageSquareQuoteIcon, SendIcon, ShieldQuestionIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, MemberName, PageHeader, PriorityBadge, SectionCard, StateBadge, TaskStatusBadge, UserAvatar } from "@/polymet/components/shared";
import { DueText } from "@/polymet/components/task-views";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { fromNow } from "@/polymet/lib/dates";
import { projectById } from "@/polymet/data/projects-data";
import { memberById } from "@/polymet/data/workspace-data";

export function ReviewsPage() {
  const ws = useWorkspace();
  const reviewer = ws.can("work.review") || ws.can("tasks.approve");
  const queue = ws.visibleTasks.filter((t) => t.status === "in-review" && t.submissions.at(-1)?.status === "submitted" && t.assigneeId !== ws.meId);
  const nonSubmissionReview = ws.visibleTasks.filter((t) => t.status === "in-review" && !t.requiresSubmission && t.assigneeId !== ws.meId);
  const proposals = ws.visibleTasks.filter((t) => t.approval === "pending");
  const myToSubmit = ws.visibleTasks.filter((t) => t.assigneeId === ws.meId && t.requiresSubmission && !["completed", "in-review"].includes(t.status) && !t.archived);
  const mySubs = ws.visibleTasks.filter((t) => t.assigneeId === ws.meId && t.submissions.length).flatMap((t) => t.submissions.map((s) => ({ s, t }))).sort((a, b) => b.s.submittedAt.localeCompare(a.s.submittedAt));
  const myProposals = ws.visibleTasks.filter((t) => t.creatorId === ws.meId && t.approval !== "not-required");
  const history = ws.visibleTasks.flatMap((t) => t.submissions.filter((s) => s.reviewedAt).map((s) => ({ s, t }))).sort((a, b) => (b.s.reviewedAt ?? "").localeCompare(a.s.reviewedAt ?? ""));

  return (
    <div>
      <PageHeader title="Reviews & approvals" description="Submitted work, proposed tasks and their review history." />
      <Tabs defaultValue={reviewer ? "queue" : "mine"}>
        <TabsList className="mb-4 h-9 max-w-full justify-start overflow-x-auto">
          {reviewer && <TabsTrigger value="queue">Review queue <span className="ml-1 text-muted-foreground">{queue.length + nonSubmissionReview.length}</span></TabsTrigger>}
          {ws.can("tasks.approve") && <TabsTrigger value="proposals">Task proposals <span className="ml-1 text-muted-foreground">{proposals.length}</span></TabsTrigger>}
          {ws.role !== "supervisor" && <TabsTrigger value="mine">My submissions</TabsTrigger>}
          <TabsTrigger value="history">Review history</TabsTrigger>
        </TabsList>

        {reviewer && (
          <TabsContent value="queue" className="space-y-3">
            {queue.length + nonSubmissionReview.length === 0 && <EmptyState icon={ClipboardCheckIcon} title="Queue is clear" description="New submissions will appear here." />}
            {queue.map((t) => {
              const s = t.submissions.at(-1)!;
              return (
                <div key={t.id} className="rounded-lg border bg-card p-4 shadow-xs">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{t.key} · {projectById(t.projectId)?.name} · version {s.version}</p>
                      <Link to={`/app/tasks/${t.id}`} className="font-medium hover:text-primary">{t.title}</Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><MemberName id={s.submittedBy} /> submitted {fromNow(s.submittedAt)} <DueText iso={t.due} /><PriorityBadge priority={t.priority} /></div>
                    </div>
                    <Button asChild size="sm"><Link to={`/app/tasks/${t.id}`}>Open review</Link></Button>
                  </div>
                  <div className="mt-3 rounded-md bg-muted/40 p-3 text-sm">
                    {t.instructions && <p className="mb-2 text-xs text-muted-foreground"><span className="font-semibold">Instructions:</span> {t.instructions}</p>}
                    <p>{s.note}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {s.links.map((l) => <span key={l} className="inline-flex items-center gap-1 rounded border bg-background px-2 py-0.5 text-xs"><LinkIcon className="h-3 w-3" />{l.replace("https://", "")}</span>)}
                      {s.files.map((f) => <span key={f.name} className="inline-flex items-center gap-1 rounded border bg-background px-2 py-0.5 text-xs"><FileIcon className="h-3 w-3" />{f.name}</span>)}
                    </div>
                    {t.submissions.length > 1 && <p className="mt-2 text-xs text-muted-foreground">Previous feedback: “{t.submissions.at(-2)?.feedback}”</p>}
                  </div>
                </div>
              );
            })}
            {nonSubmissionReview.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 rounded-lg border bg-card p-4">
                <div><p className="text-xs text-muted-foreground">{t.key} · marked ready for review</p><Link to={`/app/tasks/${t.id}`} className="font-medium hover:text-primary">{t.title}</Link></div>
                <Button size="sm" onClick={() => { actions.updateTask(t.id, () => ({ status: "completed" }), "approved and completed"); toast.success("Marked complete"); }}>Approve</Button>
              </div>
            ))}
          </TabsContent>
        )}

        {ws.can("tasks.approve") && (
          <TabsContent value="proposals" className="space-y-3">
            {proposals.length === 0 && <EmptyState icon={ShieldQuestionIcon} title="No task proposals" />}
            {proposals.map((t) => (
              <div key={t.id} className="rounded-lg border bg-card p-4 shadow-xs">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{t.key} · {projectById(t.projectId)?.name}</p>
                    <Link to={`/app/tasks/${t.id}`} className="font-medium hover:text-primary">{t.title}</Link>
                    <p className="mt-1 text-xs text-muted-foreground">Proposed by {memberById(t.creatorId)?.name} · assign to {memberById(t.assigneeId)?.name}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => { actions.updateTask(t.id, () => ({ approval: "changes-requested" }), "requested changes to the proposal"); toast("Changes requested"); }}>Request changes</Button>
                    <Button size="sm" variant="outline" onClick={() => { actions.updateTask(t.id, () => ({ approval: "rejected", archived: true }), "rejected the proposal"); toast("Proposal rejected"); }}>Reject</Button>
                    <Button size="sm" onClick={() => { actions.updateTask(t.id, () => ({ approval: "approved" }), "approved the proposed task"); toast.success("Approved — now visible in project"); }}>Approve</Button>
                  </div>
                </div>
                {t.source && <div className="mt-3 flex gap-2 rounded-md border-l-4 border-brand-purple bg-muted/30 p-2.5 text-sm"><MessageSquareQuoteIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-purple" /><span><span className="text-xs text-muted-foreground">{memberById(t.source.authorId)?.name} in {t.source.conversationName}:</span><br />{t.source.excerpt}</span></div>}
              </div>
            ))}
          </TabsContent>
        )}

        <TabsContent value="mine" className="space-y-4">
          <SectionCard title="Needs your submission" contentClassName="p-0">
            {myToSubmit.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Nothing waiting on you.</p> : (
              <ul className="divide-y">{myToSubmit.map((t) => <li key={t.id}><Link to={`/app/tasks/${t.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-muted/50"><div className="min-w-0 flex-1"><p className="text-sm font-medium">{t.title}</p><p className="text-xs text-muted-foreground">{t.deliverables?.join(", ") ?? "Deliverable required"}</p></div><TaskStatusBadge status={t.status} /><DueText iso={t.due} /><SendIcon className="h-4 w-4 text-primary" /></Link></li>)}</ul>
            )}
          </SectionCard>
          <SectionCard title="Submission history" contentClassName="p-0">
            {mySubs.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No submissions yet.</p> : (
              <ul className="divide-y">{mySubs.map(({ s, t }) => <li key={s.id}><Link to={`/app/tasks/${t.id}`} className="block px-4 py-3 hover:bg-muted/50"><div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">{t.title} <span className="text-xs text-muted-foreground">v{s.version}</span></span><StateBadge state={s.status} /></div>{s.feedback && <p className="mt-1 text-xs text-muted-foreground">“{s.feedback}”</p>}</Link></li>)}</ul>
            )}
          </SectionCard>
          {myProposals.length > 0 && (
            <SectionCard title="Tasks I proposed" contentClassName="p-0">
              <ul className="divide-y">{myProposals.map((t) => <li key={t.id}><Link to={`/app/tasks/${t.id}`} className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/50"><span className="text-sm">{t.title}</span><StateBadge state={t.approval} /></Link></li>)}</ul>
            </SectionCard>
          )}
        </TabsContent>

        <TabsContent value="history">
          <SectionCard title="Completed reviews" contentClassName="p-0">
            <ul className="divide-y">
              {history.map(({ s, t }) => (
                <li key={s.id} className="flex gap-3 px-4 py-3">
                  <UserAvatar memberId={s.reviewerId} size="sm" />
                  <div className="min-w-0 flex-1 text-sm"><p><span className="font-medium">{memberById(s.reviewerId)?.name}</span> <span className="text-muted-foreground">reviewed</span> <Link to={`/app/tasks/${t.id}`} className="font-medium hover:text-primary">{t.key} v{s.version}</Link></p><p className="text-xs text-muted-foreground">{s.feedback}</p></div>
                  <StateBadge state={s.status} />
                </li>
              ))}
            </ul>
          </SectionCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
