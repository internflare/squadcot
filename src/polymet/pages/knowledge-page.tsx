import { NotFoundPage } from "@/polymet/pages/not-found-page";
import { useReducer } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  BookOpenIcon, FileIcon, FileTextIcon, FolderIcon, GraduationCapIcon, LinkIcon, LockIcon, MessageSquareIcon, PlayCircleIcon, PlusIcon, ScaleIcon, SearchIcon, ShieldIcon, type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, MemberName, PageHeader, PermissionDenied, StateBadge, UserAvatar } from "@/polymet/components/shared";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtDate, fromNow } from "@/polymet/lib/dates";
import { collections, docs as seedDocs } from "@/polymet/data/knowledge-data";
import { decisions, projectById } from "@/polymet/data/projects-data";
import { conversations } from "@/polymet/data/messages-data";
import { memberById } from "@/polymet/data/workspace-data";
import type { KnowledgeDoc } from "@/polymet/lib/types";

const TYPE_ICON: Record<KnowledgeDoc["type"], LucideIcon> = { policy: ShieldIcon, guide: BookOpenIcon, "project-doc": FileTextIcon, training: GraduationCapIcon, video: PlayCircleIcon, link: LinkIcon, file: FileIcon };

const KNOWLEDGE_SECTIONS = ["library", "documents", "decisions"];

export function KnowledgePage() {
  const { section = "library" } = useParams();
  if (!KNOWLEDGE_SECTIONS.includes(section)) return <NotFoundPage />;
  return <KnowledgeView />;
}

interface KnowledgeState {
  docs: KnowledgeDoc[];
  q: string;
  collection: string;
  status: string;
  newOpen: boolean;
  form: { title: string; collection: string; type: KnowledgeDoc["type"]; access: KnowledgeDoc["access"]; summary: string };
}

type KnowledgeAction =
  | { type: "patch"; patch: Partial<KnowledgeState> }
  | { type: "addDoc"; doc: KnowledgeDoc }
  | { type: "updateDoc"; id: string; patch: Partial<KnowledgeDoc> }
  | { type: "setFormField"; patch: Partial<KnowledgeState["form"]> };

function knowledgeReducer(state: KnowledgeState, action: KnowledgeAction): KnowledgeState {
  switch (action.type) {
    case "patch":
      return { ...state, ...action.patch };
    case "addDoc":
      return { ...state, docs: [action.doc, ...state.docs] };
    case "updateDoc":
      return { ...state, docs: state.docs.map((d) => (d.id === action.id ? { ...d, ...action.patch } : d)) };
    case "setFormField":
      return { ...state, form: { ...state.form, ...action.patch } };
    default:
      return state;
  }
}

function KnowledgeView() {
  const { section = "library" } = useParams();
  const [params, setParams] = useSearchParams();
  const ws = useWorkspace();
  const [state, dispatch] = useReducer(knowledgeReducer, {
    docs: seedDocs,
    q: "",
    collection: "all",
    status: "published",
    newOpen: params.get("new") === "1",
    form: { title: "", collection: "Team guides", type: "guide", access: "workspace", summary: "" },
  });
  const { docs, q, collection, status, newOpen, form } = state;
  const patch = (p: Partial<KnowledgeState>) => dispatch({ type: "patch", patch: p });

  if (!ws.can("knowledge.view")) return <PermissionDenied description="Company knowledge isn't shared with external supervisors." />;
  const manage = ws.can("knowledge.manage");
  const projectIds = new Set(ws.visibleProjects.map((p) => p.id));
  const accessible = docs.filter((d) => (d.access !== "project" || (d.projectId && projectIds.has(d.projectId))) && (d.access !== "restricted" || ws.can("workspace.settings")) && (d.status !== "draft" || manage || d.ownerId === ws.meId) && (d.status !== "archived" || manage));
  const filtered = accessible
    .filter((d) => collection === "all" || d.collection === collection)
    .filter((d) => status === "all" || d.status === status)
    .filter((d) => !q || `${d.title} ${d.summary}`.toLowerCase().includes(q.toLowerCase()));
  const openDoc = accessible.find((d) => d.id === params.get("doc"));

  const create = (publish: boolean) => {
    if (!form.title.trim()) return toast.error("Add a title");
    dispatch({ type: "addDoc", doc: { id: `kb-${Date.now()}`, ...form, status: publish ? "published" : "draft", ownerId: ws.meId, updatedAt: new Date().toISOString(), accessLabel: form.access === "workspace" ? "Everyone" : form.access } });
    patch({ newOpen: false });
    toast.success(publish ? "Published to knowledge base" : "Draft saved");
  };

  const header = { library: ["Knowledge base", "Policies, guides, training and project documentation — retained even when people move on."], documents: ["Documents & resources", "Every document you have access to, with owner, status and access level."], decisions: ["Decisions & project history", "A durable log of key decisions, linked to the conversations where they were made."] }[section as "library"] ?? ["Knowledge base", ""];

  return (
    <div>
      <PageHeader title={header[0]} description={header[1]} actions={manage && section !== "decisions" && <Button onClick={() => patch({ newOpen: true })}><PlusIcon className="h-4 w-4" />Add knowledge item</Button>} />

      {section === "decisions" ? (
        <div className="space-y-3">
          {decisions.filter((d) => projectIds.has(d.projectId) || (manage && d.projectId === "p-legacy")).sort((a, b) => b.at.localeCompare(a.at)).map((d) => {
            const conv = conversations.find((c) => c.id === d.sourceConversationId);
            return (
              <Card key={d.id} className="shadow-xs">
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5"><ScaleIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-purple" /><div><p className="font-medium">{d.title}</p><p className="text-xs text-muted-foreground"><Link to={`/app/projects/${d.projectId}`} className="hover:text-foreground">{projectById(d.projectId)?.name}</Link> · {fmtDate(d.at)}</p></div></div>
                    <StateBadge state={d.status} />
                  </div>
                  <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                    <div><dt className="text-xs font-semibold text-muted-foreground">Context</dt><dd>{d.context}</dd></div>
                    <div><dt className="text-xs font-semibold text-muted-foreground">Outcome</dt><dd>{d.outcome}</dd></div>
                  </dl>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs"><span className="flex items-center gap-1.5">Decided by <MemberName id={d.decidedBy} /></span>{conv && <Link to={`/app/inbox?c=${conv.id}`} className="inline-flex items-center gap-1 text-brand-purple hover:underline"><MessageSquareIcon className="h-3 w-3" />#{conv.name}</Link>}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <>
          {section === "library" && (
            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              {collections.map((c) => (
                <button key={c.id} onClick={() => patch({ collection: collection === c.id ? "all" : c.id })} className={`rounded-lg border bg-card p-3 text-left transition hover:border-primary/40 ${collection === c.id ? "border-primary bg-orange-50/60 dark:bg-orange-950/20" : ""}`} aria-pressed={collection === c.id}>
                  <FolderIcon className="h-4 w-4 text-primary" /><p className="mt-2 text-sm font-medium leading-tight">{c.id}</p><p className="text-xs text-muted-foreground">{accessible.filter((d) => d.collection === c.id).length} items</p>
                </button>
              ))}
            </div>
          )}
          <div className="mb-4 flex flex-wrap gap-2">
            <div className="relative w-full sm:w-72"><SearchIcon className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={q} onChange={(e) => patch({ q: e.target.value })} placeholder="Search knowledge" className="h-9 pl-8" aria-label="Search knowledge" /></div>
            <Select value={collection} onValueChange={(v) => patch({ collection: v })}><SelectTrigger className="h-9 w-full sm:w-48" aria-label="Collection"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All collections</SelectItem>{collections.map((c) => <SelectItem key={c.id} value={c.id}>{c.id}</SelectItem>)}</SelectContent></Select>
            <Select value={status} onValueChange={(v) => patch({ status: v })}><SelectTrigger className="h-9 w-full sm:w-36" aria-label="Status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="published">Published</SelectItem>{(manage || accessible.some((d) => d.status === "draft")) && <SelectItem value="draft">Drafts</SelectItem>}{manage && <SelectItem value="archived">Archived</SelectItem>}<SelectItem value="all">All</SelectItem></SelectContent></Select>
          </div>
          {filtered.length === 0 ? <EmptyState icon={BookOpenIcon} title="Nothing found" description="Try a different search or collection." /> : section === "library" ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((d) => { const Icon = TYPE_ICON[d.type]; return (
                <button key={d.id} onClick={() => setParams({ doc: d.id })} className="rounded-lg border bg-card p-4 text-left shadow-xs transition hover:border-primary/40">
                  <div className="flex items-start justify-between gap-2"><Icon className="h-5 w-5 text-brand-purple" /><div className="flex gap-1.5">{d.required && <span className="rounded border border-orange-200 bg-orange-50 px-1.5 text-[11px] text-orange-900 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-200">Required</span>}<StateBadge state={d.status} /></div></div>
                  <p className="mt-2 font-medium">{d.title}</p><p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{d.summary}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><UserAvatar memberId={d.ownerId} size="xs" />{memberById(d.ownerId)?.name.split(" ")[0]} · {fromNow(d.updatedAt)}</span><span className="flex items-center gap-1"><LockIcon className="h-3 w-3" />{d.accessLabel}</span></div>
                </button>
              ); })}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border bg-card">
              <Table>
                <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="min-w-[220px]">Title</TableHead><TableHead>Collection</TableHead><TableHead>Type</TableHead><TableHead>Owner</TableHead><TableHead>Updated</TableHead><TableHead>Access</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {filtered.map((d) => (
                    <TableRow key={d.id} className="cursor-pointer" onClick={() => setParams({ doc: d.id })}>
                      <TableCell><button className="text-left font-medium hover:text-primary">{d.title}</button></TableCell>
                      <TableCell className="text-sm">{d.collection}</TableCell>
                      <TableCell className="text-xs capitalize">{d.type.replace("-", " ")}</TableCell>
                      <TableCell><MemberName id={d.ownerId} /></TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{fmtDate(d.updatedAt)}</TableCell>
                      <TableCell className="text-xs">{d.accessLabel}</TableCell>
                      <TableCell><StateBadge state={d.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}

      <Sheet open={!!openDoc} onOpenChange={(o) => !o && setParams({})}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {openDoc && (
            <>
              <SheetHeader><SheetTitle>{openDoc.title}</SheetTitle><SheetDescription>{openDoc.collection} · {openDoc.readTime}</SheetDescription></SheetHeader>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs"><StateBadge state={openDoc.status} /><span className="flex items-center gap-1 rounded border px-1.5 py-0.5"><LockIcon className="h-3 w-3" />{openDoc.accessLabel}</span>{openDoc.projectId && <Link to={`/app/projects/${openDoc.projectId}`} className="rounded border px-1.5 py-0.5 hover:border-primary/40">{projectById(openDoc.projectId)?.name}</Link>}</div>
              <div className="mt-5 space-y-3 text-sm leading-relaxed">
                <p className="font-medium">{openDoc.summary}</p>
                {openDoc.type === "video" ? <div className="flex aspect-video items-center justify-center rounded-lg bg-muted"><PlayCircleIcon className="h-10 w-10 text-muted-foreground" /></div> : <p className="text-muted-foreground">Document content is rendered here from the knowledge store. This preview shows metadata and summary.</p>}
              </div>
              <dl className="mt-6 grid grid-cols-2 gap-3 border-t pt-4 text-sm">
                <div><dt className="text-xs text-muted-foreground">Content owner</dt><dd><MemberName id={openDoc.ownerId} /></dd></div>
                <div><dt className="text-xs text-muted-foreground">Last updated</dt><dd>{fmtDate(openDoc.updatedAt)}</dd></div>
              </dl>
              {memberById(openDoc.ownerId)?.status === "removed" && <p className="mt-3 rounded-md bg-muted p-2.5 text-xs">The original author has left. This content is retained as company knowledge — an admin can reassign ownership.</p>}
              <div className="mt-6 flex flex-wrap gap-2">
                {openDoc.required && <Button onClick={() => toast.success("Acknowledged", { description: "Recorded on your onboarding checklist." })}>Acknowledge policy</Button>}
                {manage && openDoc.status === "draft" && <Button onClick={() => { dispatch({ type: "updateDoc", id: openDoc.id, patch: { status: "published", updatedAt: new Date().toISOString() } }); toast.success("Published"); }}>Publish</Button>}
                {manage && openDoc.status === "published" && <Button variant="outline" onClick={() => { dispatch({ type: "updateDoc", id: openDoc.id, patch: { status: "archived" } }); toast("Archived — still retained"); }}>Archive</Button>}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={newOpen} onOpenChange={(o) => patch({ newOpen: o })}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add knowledge item</DialogTitle><DialogDescription>Documents, guides, videos or links. Choose who can access it.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="kb-title">Title</Label><Input id="kb-title" value={form.title} onChange={(e) => dispatch({ type: "setFormField", patch: { title: e.target.value } })} /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Collection</Label><Select value={form.collection} onValueChange={(v) => dispatch({ type: "setFormField", patch: { collection: v } })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{collections.map((c) => <SelectItem key={c.id} value={c.id}>{c.id}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1.5"><Label>Type</Label><Select value={form.type} onValueChange={(v) => dispatch({ type: "setFormField", patch: { type: v as KnowledgeDoc["type"] } })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.keys(TYPE_ICON).map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace("-", " ")}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="space-y-1.5"><Label>Access</Label><Select value={form.access} onValueChange={(v) => dispatch({ type: "setFormField", patch: { access: v as KnowledgeDoc["access"] } })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="workspace">Everyone in workspace</SelectItem><SelectItem value="team">A team</SelectItem><SelectItem value="role">Specific roles</SelectItem><SelectItem value="project">Project members</SelectItem><SelectItem value="restricted">Admins only</SelectItem></SelectContent></Select></div>
            <div className="space-y-1.5"><Label htmlFor="kb-sum">Summary / content</Label><Textarea id="kb-sum" rows={4} value={form.summary} onChange={(e) => dispatch({ type: "setFormField", patch: { summary: e.target.value } })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => create(false)}>Save draft</Button><Button onClick={() => create(true)}>Publish</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
