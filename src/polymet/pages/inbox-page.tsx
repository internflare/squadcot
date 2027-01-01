import { useEffect, useMemo, useReducer, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeftIcon, ChevronDownIcon, ChevronRightIcon, FolderKanbanIcon, HashIcon, InfoIcon, LockIcon,
  MessageSquarePlusIcon, PaperclipIcon, PencilIcon, PinIcon, PlusIcon, SearchIcon, UserPlusIcon,
  UsersIcon, ListChecksIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { EmptyState, MemberName, RoleBadge, TaskStatusBadge } from "@/polymet/components/shared";
import { ConversationIcon, MessageThread, conversationTitle } from "@/polymet/components/message-thread";
import { TaskFormSheet } from "@/polymet/components/task-form-sheet";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtRelative } from "@/polymet/lib/dates";
import { memberById } from "@/polymet/data/workspace-data";
import { projectById } from "@/polymet/data/projects-data";
import type { Conversation, ConversationType, Message } from "@/polymet/lib/types";

type Filter = "all" | ConversationType | "unread";
type DialogMode = "new-channel" | "new-room" | "edit" | null;
interface DialogTarget {
  mode: DialogMode;
  conversation?: Conversation;
  /** Parent channel when creating a room. */
  parent?: Conversation;
}

interface InboxState {
  filter: Filter;
  query: string;
  showDetails: boolean;
  taskMsg: Message | null;
  dialog: DialogTarget | null;
  composeOpen: boolean;
  memberDialog: boolean;
  channelMembers: string[];
  collapsed: string[];
}

type InboxAction =
  | { type: "patch"; patch: Partial<InboxState> }
  | { type: "toggleCollapse"; id: string };

function inboxReducer(state: InboxState, action: InboxAction): InboxState {
  switch (action.type) {
    case "patch":
      return { ...state, ...action.patch };
    case "toggleCollapse":
      return { ...state, collapsed: state.collapsed.includes(action.id) ? state.collapsed.filter((id) => id !== action.id) : [...state.collapsed, action.id] };
  }
}

const unreadLabel = (count: number) => (count > 99 ? "99+" : String(count));

/** A Discord-style workspace chat: direct messages, channels that hold rooms, and project channels. */
export function InboxPage() {
  const ws = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [state, dispatch] = useReducer(inboxReducer, {
    filter: "all",
    query: "",
    showDetails: false,
    taskMsg: null,
    dialog: null,
    composeOpen: params.get("compose") === "1",
    memberDialog: false,
    channelMembers: [],
    collapsed: [],
  });
  const { filter, query, showDetails, taskMsg, dialog, composeOpen, memberDialog, channelMembers, collapsed } = state;
  const patch = (p: Partial<InboxState>) => dispatch({ type: "patch", patch: p });

  const conversations = ws.visibleConversations;
  const activeId = params.get("c") ?? conversations[0]?.id;
  const active = conversations.find((c) => c.id === activeId);
  const parentChannel = active?.parentId ? conversations.find((c) => c.id === active.parentId) : undefined;
  const memberTarget = active?.type === "channel" ? active : parentChannel;
  const project = active?.projectId ? projectById(active.projectId) : undefined;

  // Opening a conversation loads its history (which also marks it read server-side) and
  // tells the store which thread is visible so incoming messages auto-acknowledge receipts.
  useEffect(() => {
    if (!activeId) {
      actions.setActiveConversation("");
      return;
    }
    actions.setActiveConversation(activeId);
    actions.loadConversation(activeId);
    return () => actions.setActiveConversation("");
  }, [activeId]);

  // Returning to the tab with a thread open counts as reading everything that arrived.
  useEffect(() => {
    if (!activeId) return;
    const onFocus = () => {
      if (document.visibilityState === "visible") void actions.markConversationRead(activeId);
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [activeId]);

  const lastMsg = (c: Conversation, loaded: Message[]) =>
    loaded.length ? loaded[loaded.length - 1] : c.lastMessage ? ({ ...c.lastMessage } as Message) : undefined;

  const matchesQuery = (c: Conversation, loaded: Message[]) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return conversationTitle(c, ws.meId).toLowerCase().includes(q) || (c.topic ?? "").toLowerCase().includes(q) || loaded.some((m) => m.conversationId === c.id && m.body.toLowerCase().includes(q));
  };

  const filterMatches = (c: Conversation) => (filter === "all" ? true : filter === "unread" ? c.unread > 0 : c.type === filter);

  const directList = useMemo(() => conversations
    .filter((c) => c.type === "direct" && filterMatches(c) && matchesQuery(c, ws.messages))
    .sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "")), [conversations, filter, query, ws.messages, ws.meId]);

  const channelRoots = useMemo(() => conversations
    .filter((c) => c.type === "channel" && !c.parentId)
    .map((channel) => {
      const rooms = conversations
        .filter((room) => room.parentId === channel.id)
        .sort((a, b) => a.name.localeCompare(b.name));
      const selfMatches = matchesQuery(channel, ws.messages);
      const matchingRooms = rooms.filter((room) => matchesQuery(room, ws.messages));
      const visible = (selfMatches || matchingRooms.length > 0) && (filter === "all" ? true : filter === "unread" ? channel.unread + rooms.reduce((n, r) => n + r.unread, 0) > 0 : filter === "channel");
      return { channel, rooms, matchingRooms, visible, unread: channel.unread + rooms.reduce((n, r) => n + r.unread, 0) };
    })
    .filter((entry) => entry.visible), [conversations, filter, query, ws.messages]);

  const projectList = useMemo(() => conversations
    .filter((c) => c.type === "project" && filterMatches(c) && matchesQuery(c, ws.messages))
    .sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "")), [conversations, filter, query, ws.messages]);

  const messages = active ? ws.messages.filter((m) => m.conversationId === active.id) : [];
  const linkedTasks = active ? ws.visibleTasks.filter((t) => t.source?.conversationId === active.id || (active.projectId && t.projectId === active.projectId && t.status !== "completed")).slice(0, 6) : [];
  const files = messages.flatMap((m) => m.attachments ?? []);

  const select = (id: string) => {
    const conversation = conversations.find((c) => c.id === id);
    // Opening a channel with rooms enters its first room; channels without rooms hold messages themselves.
    if (conversation?.type === "channel" && !conversation.parentId) {
      const rooms = conversations.filter((c) => c.parentId === conversation.id).sort((a, b) => a.name.localeCompare(b.name));
      if (rooms.length > 0) {
        if (collapsed.includes(conversation.id)) dispatch({ type: "toggleCollapse", id: conversation.id });
        setParams({ c: rooms[0].id });
        return;
      }
      if (!collapsed.includes(conversation.id)) dispatch({ type: "toggleCollapse", id: conversation.id });
    }
    setParams({ c: id });
  };

  const startDirect = async (memberId: string) => {
    patch({ composeOpen: false });
    const existing = conversations.find((c) => c.type === "direct" && c.memberIds.includes(memberId) && c.memberIds.includes(ws.meId));
    if (existing) {
      setParams({ c: existing.id });
      return;
    }
    const conversation = await actions.createConversation({ type: "direct", memberIds: [memberId] });
    if (conversation) setParams({ c: conversation.id });
  };

  const saveChannelMembers = async () => {
    if (!memberTarget || memberTarget.type === "direct") return;
    if (await actions.updateConversation(memberTarget.id, { memberIds: channelMembers })) {
      toast.success("Channel members updated");
      patch({ memberDialog: false });
    }
  };

  const Row = ({ c, indent = false }: { c: Conversation; indent?: boolean }) => {
    const last = lastMsg(c, ws.messages);
    const isActive = c.id === activeId;
    return (
      <li>
        <button
          onClick={() => select(c.id)}
          className={cn(
            "flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            indent && "pl-6",
            isActive && "bg-orange-50 hover:bg-orange-50 dark:bg-orange-950/30",
          )}
          aria-current={isActive}
        >
          {c.type === "room"
            ? <span className="mt-0.5 text-muted-foreground"><HashIcon className="h-4 w-4" /></span>
            : <ConversationIcon c={c} meId={ws.meId} />}
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2">
              <span className={cn("truncate text-sm", c.unread > 0 ? "font-semibold" : "font-medium")}>{c.type === "direct" ? conversationTitle(c, ws.meId) : c.name}</span>
              {last && <span className="shrink-0 text-[11px] text-muted-foreground">{fmtRelative(last.sentAt)}</span>}
            </span>
            <span className="flex items-center justify-between gap-2">
              <span className={cn("truncate text-xs", c.unread > 0 ? "text-foreground" : "text-muted-foreground")}>
                {last ? `${last.authorId === ws.meId ? "You" : memberById(last.authorId)?.name.split(" ")[0] ?? "Someone"}: ${last.body || "Sent an attachment"}` : "No messages yet"}
              </span>
              {c.unread > 0 && <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground" aria-label={`${c.unread} unread`}>{unreadLabel(c.unread)}</span>}
            </span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className="relative -mx-4 -my-5 flex h-[calc(100svh-3.5rem)] overflow-hidden border-t-0 sm:-mx-6 lg:-mx-8 lg:-my-6">
      {/* Sidebar */}
      <aside className={cn("flex w-full shrink-0 flex-col border-r bg-background md:w-80", active && "hidden md:flex")}>
        <div className="space-y-3 border-b p-3">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-semibold">Inbox</h1>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="New message" onClick={() => patch({ composeOpen: true })}><MessageSquarePlusIcon className="h-4 w-4" /></Button>
              {ws.can("channels.manage") && <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Create channel" onClick={() => patch({ dialog: { mode: "new-channel" } })}><PlusIcon className="h-4 w-4" /></Button>}
            </div>
          </div>
          <div className="relative">
            <SearchIcon className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(e) => patch({ query: e.target.value })} placeholder="Search conversations" className="h-9 pl-8" aria-label="Search conversations" />
          </div>
          <Tabs value={filter} onValueChange={(v) => patch({ filter: v as Filter })}>
            <TabsList className="grid h-8 w-full grid-cols-5">
              <TabsTrigger value="all" className="px-1 text-[11px]">All</TabsTrigger>
              <TabsTrigger value="unread" className="px-1 text-[11px]">Unread</TabsTrigger>
              <TabsTrigger value="direct" className="px-1 text-[11px]">DMs</TabsTrigger>
              <TabsTrigger value="channel" className="px-1 text-[11px]">Channels</TabsTrigger>
              <TabsTrigger value="project" className="px-1 text-[11px]">Projects</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {directList.length === 0 && channelRoots.length === 0 && projectList.length === 0 && (
            <EmptyState title="No conversations found" description="Try another search or start a new conversation." className="m-2" />
          )}

          {directList.length > 0 && (
            <>
              <p className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Direct messages</p>
              <ul className="space-y-0.5">{directList.map((c) => <Row key={c.id} c={c} />)}</ul>
            </>
          )}

          {channelRoots.length > 0 && (
            <>
              <p className="flex items-center justify-between px-2.5 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Channels
                {ws.can("channels.manage") && <button className="inline-flex items-center gap-0.5 normal-case tracking-normal hover:text-foreground" onClick={() => patch({ dialog: { mode: "new-channel" } })} aria-label="Create channel"><PlusIcon className="h-3 w-3" />New</button>}
              </p>
              <ul className="space-y-1">
                {channelRoots.map(({ channel, rooms, matchingRooms, unread }) => {
                  const isCollapsed = collapsed.includes(channel.id) && !rooms.some((r) => r.id === activeId || r.parentId === activeId);
                  const inChannel = activeId === channel.id || rooms.some((r) => r.id === activeId);
                  return (
                    <li key={channel.id}>
                      <div className={cn("group flex items-center gap-1 rounded-md px-1.5 py-1.5", inChannel && "bg-muted/50")}>
                        <button
                          className="rounded p-0.5 text-muted-foreground hover:bg-muted"
                          aria-label={isCollapsed ? `Expand ${channel.name}` : `Collapse ${channel.name}`}
                          aria-expanded={!isCollapsed}
                          onClick={() => dispatch({ type: "toggleCollapse", id: channel.id })}
                        >
                          {isCollapsed ? <ChevronRightIcon className="h-3.5 w-3.5" /> : <ChevronDownIcon className="h-3.5 w-3.5" />}
                        </button>
                        <button className="flex min-w-0 flex-1 items-center gap-1.5 text-left" onClick={() => select(channel.id)}>
                          {channel.private ? <LockIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /> : <HashIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                          <span className={cn("truncate text-sm", unread > 0 ? "font-semibold" : "font-medium")}>{channel.name}</span>
                        </button>
                        {unread > 0 && <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground" aria-label={`${unread} unread`}>{unreadLabel(unread)}</span>}
                        {ws.can("channels.manage") && (
                          <button className="rounded p-0.5 text-muted-foreground opacity-0 hover:bg-muted group-hover:opacity-100 focus:opacity-100" aria-label={`Create room in ${channel.name}`} onClick={() => patch({ dialog: { mode: "new-room", parent: channel } })}><PlusIcon className="h-3.5 w-3.5" /></button>
                        )}
                      </div>
                      {!isCollapsed && (
                        <ul className="mt-0.5 space-y-0.5">
                          {rooms.filter((r) => matchingRooms.includes(r) || matchesQuery(channel, ws.messages) || !query.trim()).map((room) => <Row key={room.id} c={room} indent />)}
                          {rooms.length === 0 && (
                            <li className="px-6 py-1 text-[11px] text-muted-foreground">
                              No rooms yet{ws.can("channels.manage") ? " — use + to add one" : ""}
                            </li>
                          )}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {projectList.length > 0 && (
            <>
              <p className="px-2.5 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Project channels</p>
              <ul className="space-y-0.5">{projectList.map((c) => <Row key={c.id} c={c} />)}</ul>
            </>
          )}
        </div>
      </aside>

      {/* Thread */}
      <section className={cn("flex min-w-0 flex-1 flex-col bg-background", !active && "hidden md:flex")}>
        {!active ? (
          <EmptyState title="Select a conversation" description="Choose a direct message, a channel room or a project conversation." className="m-auto border-0" />
        ) : (
          <>
            <div className="flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:px-4">
              <Button variant="ghost" size="icon" className="h-8 w-8 md:hidden" aria-label="Back to conversations" onClick={() => setParams({})}><ArrowLeftIcon className="h-4 w-4" /></Button>
              <ConversationIcon c={active} meId={ws.meId} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                  {active.type === "direct" ? conversationTitle(active, ws.meId) : active.type === "room" ? `#${active.name}` : active.type === "project" ? `#${active.name}` : `#${active.name}`}
                  {active.private && <LockIcon className="h-3 w-3 text-muted-foreground" aria-label="Private" />}
                  {parentChannel && <span className="hidden truncate text-xs font-normal text-muted-foreground sm:inline">· {parentChannel.name}</span>}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {active.type === "direct" ? memberById(active.memberIds.find((id) => id !== ws.meId))?.title : active.topic || (active.type === "room" ? `Room in ${parentChannel?.name ?? "channel"}` : undefined)}
                  {project && <> · <Link to={`/app/projects/${project.id}?tab=discussion`} className="font-medium text-brand-purple hover:underline">{project.name}</Link></>}
                </p>
              </div>
              {active.type !== "direct" && <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex"><UsersIcon className="h-3.5 w-3.5" />{active.memberIds.length}</span>}
              <Button variant={showDetails ? "secondary" : "ghost"} size="icon" className="h-8 w-8" aria-label="Conversation details" aria-pressed={showDetails} onClick={() => dispatch({ type: "patch", patch: { showDetails: !showDetails } })}><InfoIcon className="h-4 w-4" /></Button>
            </div>
            {messages.some((m) => m.pinned) && (
              <div className="flex items-center gap-2 border-b bg-orange-50/60 px-4 py-2 text-xs dark:bg-orange-950/20">
                <PinIcon className="h-3.5 w-3.5 shrink-0 text-orange-700 dark:text-orange-300" />
                <span className="truncate"><span className="font-medium">Pinned:</span> {messages.filter((m) => m.pinned).at(-1)?.body}</span>
              </div>
            )}
            <MessageThread conversation={active} messages={messages} onCreateTask={(m) => patch({ taskMsg: m })} />
          </>
        )}
      </section>

      {/* Details */}
      {active && showDetails && (
        <aside className="absolute inset-y-0 right-0 z-20 w-full max-w-xs shrink-0 overflow-y-auto border-l bg-background p-4 shadow-lg sm:w-80 sm:max-w-none lg:static lg:shadow-none">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Details</h2>
            <Button variant="ghost" size="sm" onClick={() => patch({ showDetails: false })}>Close</Button>
          </div>
          {active.type !== "direct" && (
            <div className="mb-5 space-y-1">
              <p className="text-sm font-medium">{active.type === "room" || active.type === "channel" || active.type === "project" ? `#${active.name}` : active.name}</p>
              <p className="text-xs text-muted-foreground">{active.topic || "No topic set"}</p>
              {active.parentId && parentChannel && <p className="text-xs text-muted-foreground">Channel: {parentChannel.name}</p>}
              {ws.can("channels.manage") && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => patch({ dialog: { mode: "edit", conversation: active } })}><PencilIcon className="h-3.5 w-3.5" />Edit</Button>
                  {active.type === "channel" && !active.parentId && (
                    <Button variant="outline" size="sm" onClick={() => patch({ dialog: { mode: "new-room", parent: active } })}><PlusIcon className="h-3.5 w-3.5" />New room</Button>
                  )}
                </div>
              )}
              {active.type === "channel" && !active.parentId && (
                <div className="mt-4">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Rooms</p>
                  {conversations.filter((c) => c.parentId === active.id).length === 0 ? (
                    <p className="text-xs text-muted-foreground">This channel has no rooms yet.</p>
                  ) : (
                    <ul className="space-y-1">
                      {conversations.filter((c) => c.parentId === active.id).sort((a, b) => a.name.localeCompare(b.name)).map((room) => (
                        <li key={room.id}>
                          <button className="flex w-full items-center justify-between gap-2 rounded-md border p-1.5 text-xs hover:border-primary/40" onClick={() => setParams({ c: room.id })}>
                            <span className="flex items-center gap-1.5"><HashIcon className="h-3 w-3" />{room.name}</span>
                            {room.unread > 0 && <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">{unreadLabel(room.unread)}</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
          {project && (
            <div className="mb-5">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Linked project</p>
              <Link to={`/app/projects/${project.id}`} className="flex items-center gap-2 rounded-md border p-2 text-sm hover:border-primary/40"><FolderKanbanIcon className="h-4 w-4 text-brand-purple" />{project.name}</Link>
            </div>
          )}
          <div className="mb-5">
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Members ({active.memberIds.length})</p>
              {ws.can("channels.manage") && active.type !== "direct" && memberTarget && <Button variant="ghost" size="sm" className="h-6 px-1.5 text-xs" onClick={() => patch({ memberDialog: true, channelMembers: memberTarget.memberIds })}><UserPlusIcon className="h-3 w-3" />Manage</Button>}
            </div>
            <ul className="space-y-2">
              {active.memberIds.map((id) => <li key={id} className="flex items-center justify-between gap-2"><MemberName id={id} sub={memberById(id)?.title} />{memberById(id) && <RoleBadge role={memberById(id)!.role} />}</li>)}
            </ul>
          </div>
          <div className="mb-5">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Related tasks</p>
            {linkedTasks.length === 0 ? <p className="text-xs text-muted-foreground">No tasks linked yet. Use “Create task” on any message.</p> : (
              <ul className="space-y-1.5">{linkedTasks.map((t) => <li key={t.id}><Link to={`/app/tasks/${t.id}`} className="flex items-center justify-between gap-2 rounded-md p-1.5 text-xs hover:bg-muted"><span className="flex min-w-0 items-center gap-1.5"><ListChecksIcon className="h-3 w-3 shrink-0" /><span className="truncate">{t.title}</span></span><TaskStatusBadge status={t.status} /></Link></li>)}</ul>
            )}
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Files</p>
            {files.length === 0 ? <p className="text-xs text-muted-foreground">No files shared.</p> : <ul className="space-y-1.5">{files.map((f) => <li key={f.name} className="flex items-center gap-1.5 text-xs"><PaperclipIcon className="h-3 w-3" />{f.name}</li>)}</ul>}
          </div>
        </aside>
      )}

      {taskMsg && <TaskFormSheet key={taskMsg.id} open={!!taskMsg} onOpenChange={(o) => !o && patch({ taskMsg: null })} sourceMessage={taskMsg} />}

      <ChannelDialog
        key={`${dialog?.mode ?? "closed"}-${dialog?.conversation?.id ?? dialog?.parent?.id ?? ""}`}
        target={dialog}
        onClose={() => patch({ dialog: null })}
        onSubmit={async (draft) => {
          if (dialog?.mode === "new-channel") {
            const created = await actions.createConversation({
              type: draft.projectId ? "project" : "channel",
              name: draft.name.trim(),
              topic: draft.topic.trim() || undefined,
              private: draft.priv,
              projectId: draft.projectId || undefined,
              memberIds: [ws.meId],
            });
            if (!created) return false;
            toast.success(`#${created.name} created`);
            patch({ dialog: null });
            setParams({ c: created.id });
            return true;
          }
          if (dialog?.mode === "new-room" && dialog.parent) {
            const created = await actions.createConversation({
              type: "room",
              parentId: dialog.parent.id,
              name: draft.name.trim(),
              topic: draft.topic.trim() || undefined,
              private: draft.priv,
              memberIds: [],
            });
            if (!created) return false;
            toast.success(`Room #${created.name} created`);
            patch({ dialog: null });
            if (collapsed.includes(dialog.parent.id)) dispatch({ type: "toggleCollapse", id: dialog.parent.id });
            setParams({ c: created.id });
            return true;
          }
          if (dialog?.mode === "edit" && dialog.conversation) {
            const target = dialog.conversation;
            const ok = await actions.updateConversation(target.id, {
              name: draft.name.trim(),
              topic: draft.topic.trim(),
              private: draft.priv,
              ...(target.type === "project" || target.type === "channel" ? { projectId: draft.projectId || null } : {}),
            });
            if (ok) toast.success("Conversation updated");
            return ok;
          }
          return false;
        }}
      />

      {/* New direct message */}
      <Dialog open={composeOpen} onOpenChange={(o) => patch({ composeOpen: o })}>
        <DialogContent>
          <DialogHeader><DialogTitle>New message</DialogTitle><DialogDescription>Start a direct conversation with a workspace member.</DialogDescription></DialogHeader>
          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {ws.visibleMembers.filter((m) => m.id !== ws.meId && m.status === "active").map((m) => (
              <li key={m.id}>
                <button className="flex w-full items-center justify-between rounded-md p-2 text-left hover:bg-muted" onClick={() => void startDirect(m.id)}>
                  <MemberName id={m.id} sub={m.title} /><RoleBadge role={m.role} />
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      {/* Manage channel members */}
      <Dialog open={memberDialog} onOpenChange={(o) => patch({ memberDialog: o })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage channel members</DialogTitle>
            <DialogDescription>{memberTarget?.type === "channel" && !memberTarget.parentId ? "Members are shared with every room in this channel." : "Changes apply to this room."} Removing someone keeps their past messages.</DialogDescription>
          </DialogHeader>
          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {ws.visibleMembers.filter((m) => m.status === "active").map((m) => (
              <li key={m.id} className="flex items-center justify-between rounded-md p-2">
                <MemberName id={m.id} sub={m.title} />
                <Checkbox
                  checked={channelMembers.includes(m.id)}
                  disabled={m.id === ws.meId}
                  onCheckedChange={(checked) => patch({
                    channelMembers: checked === true ? [...new Set([...channelMembers, m.id])] : channelMembers.filter((id) => id !== m.id),
                  })}
                  aria-label={`Include ${m.name}`}
                />
              </li>
            ))}
          </ul>
          <DialogFooter><Button onClick={() => void saveChannelMembers()}>Save changes</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface ChannelDialogState {
  name: string;
  topic: string;
  priv: boolean;
  projectId: string;
}

type ChannelDialogAction = { type: "patch"; patch: Partial<ChannelDialogState> };
function channelDialogReducer(state: ChannelDialogState, action: ChannelDialogAction): ChannelDialogState {
  switch (action.type) {
    case "patch":
      return { ...state, ...action.patch };
    default:
      return state;
  }
}

function ChannelDialog({ target, onClose, onSubmit }: { target: DialogTarget | null; onClose: () => void; onSubmit: (draft: ChannelDialogState) => Promise<boolean> }) {
  const ws = useWorkspace();
  const [submitting, setSubmitting] = useState(false);
  const [state, dispatch] = useReducer(channelDialogReducer, {
    name: target?.conversation?.name ?? "",
    topic: target?.conversation?.topic ?? "",
    priv: target?.conversation?.private ?? false,
    projectId: target?.conversation?.projectId ?? "",
  });
  const { name, topic, priv, projectId } = state;
  const patch = (p: Partial<ChannelDialogState>) => dispatch({ type: "patch", patch: p });
  const mode = target?.mode ?? null;
  const title = mode === "edit" ? "Edit conversation" : mode === "new-room" ? `New room in ${target?.parent?.name ?? "channel"}` : "Create channel";
  const description = mode === "new-room"
    ? "Rooms are chat spaces inside a channel, like Discord text channels. Everyone in the channel can join."
    : "Channels group rooms for a team conversation. You can add rooms after creating the channel.";
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="ch-name">Name</Label><Input id="ch-name" value={name} onChange={(e) => patch({ name: e.target.value.toLowerCase().replace(/\s+/g, "-") })} placeholder={mode === "new-room" ? "e.g. design-review" : "e.g. launch-planning"} /></div>
          <div className="space-y-1.5"><Label htmlFor="ch-topic">Topic</Label><Input id="ch-topic" value={topic} onChange={(e) => patch({ topic: e.target.value })} /></div>
          {mode !== "new-room" && (
            <div className="space-y-1.5">
              <Label htmlFor="ch-project">Link to project (optional)</Label>
              <select id="ch-project" value={projectId} onChange={(e) => patch({ projectId: e.target.value })} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                <option value="">None</option>
                {ws.visibleProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
          <label className="flex items-center justify-between rounded-md border p-3 text-sm"><span><span className="font-medium">Private</span><span className="block text-xs text-muted-foreground">Only invited members can find it</span></span><Switch checked={priv} onCheckedChange={(v) => patch({ priv: v })} /></label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={submitting || !name.trim()}
            onClick={async () => {
              setSubmitting(true);
              try {
                await onSubmit(state);
              } finally {
                setSubmitting(false);
              }
            }}
          >
            {mode === "edit" ? "Save" : mode === "new-room" ? "Create room" : "Create channel"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
