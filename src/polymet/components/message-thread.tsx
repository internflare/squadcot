import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  AtSignIcon, CheckCheckIcon, CornerUpLeftIcon, ExternalLinkIcon, EyeIcon, FileTextIcon, FolderKanbanIcon,
  HashIcon, ListChecksIcon, ListPlusIcon, LockIcon, MoreHorizontalIcon, PaperclipIcon, PinIcon,
  SendIcon, SmilePlusIcon, XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/polymet/components/shared";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtDate, fmtTime } from "@/polymet/lib/dates";
import { memberById } from "@/polymet/data/workspace-data";
import type { Conversation, Message, MessageReaders } from "@/polymet/lib/types";

const EMOJIS = ["👍", "🎉", "🚀", "👀", "✅", "❤️"];

export function ConversationIcon({ c, className, meId }: { c: Conversation; className?: string; meId?: string }) {
  if (c.type === "direct") {
    return <UserAvatar memberId={c.memberIds.find((id) => id !== meId) ?? c.memberIds[0]} size="sm" showStatus className={className} />;
  }
  return (
    <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md", c.type === "project" ? "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300" : "bg-muted text-muted-foreground", className)}>
      {c.private ? <LockIcon className="h-3.5 w-3.5" /> : c.type === "project" ? <FolderKanbanIcon className="h-3.5 w-3.5" /> : <HashIcon className="h-3.5 w-3.5" />}
    </span>
  );
}

/** Direct-message display name from the viewer's perspective. */
export function conversationTitle(c: Conversation, meId: string) {
  if (c.type !== "direct") return c.name;
  const other = c.memberIds.find((id) => id !== meId);
  return memberById(other)?.name ?? c.name;
}

function renderBody(body: string) {
  const parts = body.split(/(@[A-Z][a-zA-Z.]+ [A-Z][a-z]+)/g);
  return parts.map((p, i) => (p.startsWith("@")
    ? <span key={i} className="rounded bg-orange-100 px-0.5 font-medium text-orange-900 dark:bg-orange-950 dark:text-orange-200">{p}</span>
    : <span key={i}>{p}</span>));
}

interface ThreadProps {
  conversation: Conversation;
  messages: Message[];
  onCreateTask: (m: Message) => void;
}

export function MessageThread({ conversation, messages, onCreateTask }: ThreadProps) {
  const { meId, can, visibleTasks, typing } = useWorkspace();
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [files, setFiles] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [receiptsFor, setReceiptsFor] = useState<Message | null>(null);
  const [receipts, setReceipts] = useState<MessageReaders | null>(null);
  const [receiptsLoading, setReceiptsLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<number | null>(null);
  const typingActiveRef = useRef(false);

  const stopTyping = () => {
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = null;
    if (typingActiveRef.current) {
      typingActiveRef.current = false;
      actions.typing(conversation.id, false);
    }
  };

  // Leaving the conversation (or unmounting) clears any in-flight typing signal.
  useEffect(() => () => {
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    if (typingActiveRef.current) actions.typing(conversation.id, false);
  }, [conversation.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, conversation.id]);

  const onDraftChange = (value: string) => {
    setDraft(value);
    if (value.trim().length > 0) {
      if (!typingActiveRef.current) {
        typingActiveRef.current = true;
        actions.typing(conversation.id, true);
      }
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(stopTyping, 2500);
    } else {
      stopTyping();
    }
  };

  const send = async () => {
    const body = draft.trim();
    if ((!body && files.length === 0) || sending) return;
    stopTyping();
    setSendError("");
    setSending(true);
    const attachments = files.map((name) => ({ name, size: "—" }));
    const payload = {
      conversationId: conversation.id,
      authorId: meId,
      body: body || "📎 Attachment",
      replyToId: replyTo?.id,
      attachments: attachments.length ? attachments : undefined,
    };
    // Clear the composer immediately; the optimistic bubble is tracked by clientId and can be retried.
    setDraft("");
    setFiles([]);
    setReplyTo(null);
    try {
      const ok = await actions.addMessage(payload);
      if (!ok) setSendError("Message not delivered. Use Retry on the message bubble.");
    } finally {
      setSending(false);
    }
  };

  const openReceipts = async (message: Message) => {
    setReceiptsFor(message);
    setReceipts(null);
    setReceiptsLoading(true);
    try {
      setReceipts(await actions.loadReaders(message.id));
    } finally {
      setReceiptsLoading(false);
    }
  };

  const typingIndicator = [...new Set((typing ?? [])
    .filter((t) => t.conversationId === conversation.id && t.memberId !== meId)
    .map((t) => memberById(t.memberId)?.name?.split(" ")[0] ?? "Someone"))];

  const linkedTaskIds = new Set(messages.map((m) => m.linkedTaskId).filter(Boolean) as string[]);
  const conversationTaskCount = visibleTasks.filter((t) => linkedTaskIds.has(t.id)).length;

  let lastDay = "";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5" role="log" aria-label={`Messages in ${conversationTitle(conversation, meId)}`}>
        {messages.length === 0 && (
          <div className="mx-auto max-w-sm rounded-lg border border-dashed p-6 text-center">
            <p className="text-sm font-medium">No messages yet</p>
            <p className="mt-1 text-xs text-muted-foreground">Be the first to say something in {conversation.type === "direct" ? "this conversation" : `#${conversation.name}`}.</p>
          </div>
        )}
        {messages.map((m, index) => {
          const day = fmtDate(m.sentAt, "d MMM yyyy");
          const showDay = day !== lastDay;
          lastDay = day;
          const author = memberById(m.authorId);
          const mine = m.authorId === meId;
          const prev = messages[index - 1];
          const grouped = !!prev && prev.authorId === m.authorId && !showDay && Date.parse(m.sentAt) - Date.parse(prev.sentAt) < 5 * 60 * 1000;
          const parent = m.replyToId ? messages.find((x) => x.id === m.replyToId) : undefined;
          const readers = (m.readBy ?? []).filter((id) => id !== m.authorId);
          const otherReaderNames = readers.filter((id) => id !== meId).map((id) => memberById(id)?.name?.split(" ")[0] ?? "Someone");
          const task = m.linkedTaskId ? visibleTasks.find((t) => t.id === m.linkedTaskId) : undefined;
          return (
            <div key={m.id}>
              {showDay && (
                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-border" />
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{fmtDate(m.sentAt, "d MMM yyyy")}</span>
                  <span className="h-px flex-1 bg-border" />
                </div>
              )}
              <div className={cn("group relative flex gap-3 rounded-lg px-2 py-1 hover:bg-muted/40", grouped ? "mt-0.5" : "mt-3", m.status === "failed" && "bg-destructive/5")}>
                <div className="w-8 shrink-0">
                  {!grouped && (mine
                    ? <UserAvatar memberId={meId} size="sm" />
                    : <UserAvatar memberId={m.authorId} size="sm" showStatus />)}
                </div>
                <div className="min-w-0 flex-1">
                  {!grouped && (
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-sm font-semibold">{mine ? "You" : author?.name ?? "Former member"}</span>
                      {!mine && author?.title && <span className="text-[11px] text-muted-foreground">{author.title}</span>}
                      <span className="text-[11px] text-muted-foreground">{fmtTime(m.sentAt)}</span>
                      {m.pinned && <span className="inline-flex items-center gap-1 rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-medium text-orange-800 dark:bg-orange-950 dark:text-orange-200"><PinIcon className="h-2.5 w-2.5" />Pinned</span>}
                    </div>
                  )}
                  {parent && (
                    <div className="mb-1 flex items-start gap-1.5 rounded-md border-l-2 border-muted-foreground/30 bg-muted/40 px-2 py-1 text-xs text-muted-foreground">
                      <CornerUpLeftIcon className="mt-0.5 h-3 w-3 shrink-0" />
                      <span className="min-w-0"><span className="font-medium">{parent.authorId === meId ? "You" : memberById(parent.authorId)?.name ?? "Someone"}: </span>{parent.body.slice(0, 140)}</span>
                    </div>
                  )}
                  {!m.system && (
                    <div className="whitespace-pre-wrap break-words text-sm leading-relaxed [overflow-wrap:anywhere]">
                      {renderBody(m.body)}
                      {m.system && null}
                    </div>
                  )}
                  {m.attachments?.map((f) => (
                    <div key={f.name} className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs">
                      <FileTextIcon className="h-3.5 w-3.5 text-muted-foreground" />{f.name}
                    </div>
                  ))}
                  {task && (
                    <Link to={`/app/tasks/${task.id}`} className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs hover:border-primary/40">
                      <ListChecksIcon className="h-3.5 w-3.5 shrink-0 text-brand-purple" /><span className="truncate">{task.title}</span>
                    </Link>
                  )}
                  {!!m.reactions?.length && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {m.reactions.map((r) => (
                        <button key={r.emoji} onClick={() => void actions.toggleReaction(m.id, r.emoji)} className={cn("inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs", r.memberIds.includes(meId) && "border-primary/50 bg-primary/10")} aria-label={`Reacted ${r.emoji}`}>
                          <span>{r.emoji}</span><span className="text-[10px] text-muted-foreground">{r.memberIds.length}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {mine && m.status === "sending" && <p className="mt-1 text-[11px] text-muted-foreground">Sending…</p>}
                  {mine && m.status === "failed" && (
                    <p className="mt-1 flex items-center gap-2 text-[11px] text-destructive">
                      Not delivered.
                      <button className="font-medium underline hover:no-underline" onClick={() => void actions.retryMessage(m.id)}>Retry</button>
                    </p>
                  )}
                  {mine && !m.status && otherReaderNames.length > 0 && (
                    <button className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground" onClick={() => void openReceipts(m)} aria-label="View read receipts">
                      <CheckCheckIcon className="h-3 w-3" />Seen by {otherReaderNames.length > 2 ? `${otherReaderNames.slice(0, 2).join(", ")} +${otherReaderNames.length - 2}` : otherReaderNames.join(", ")}
                    </button>
                  )}
                </div>
                <div className="absolute right-2 top-0 hidden items-center gap-1 rounded-md border bg-card px-1 py-0.5 shadow-sm group-hover:flex group-focus-within:flex">
                  <Popover>
                    <PopoverTrigger asChild><Button variant="ghost" size="icon" className="h-6 w-6" aria-label="Add reaction"><SmilePlusIcon className="h-3.5 w-3.5" /></Button></PopoverTrigger>
                    <PopoverContent className="w-auto p-1" align="end">
                      <div className="flex gap-0.5">{EMOJIS.map((e) => <button key={e} className="rounded p-1 text-base hover:bg-muted" onClick={() => void actions.toggleReaction(m.id, e)} aria-label={`React ${e}`}>{e}</button>)}</div>
                    </PopoverContent>
                  </Popover>
                  <Button variant="ghost" size="icon" className="h-6 w-6" aria-label="Reply" onClick={() => { setReplyTo(m); }}><CornerUpLeftIcon className="h-3.5 w-3.5" /></Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-6 w-6" aria-label="More actions"><MoreHorizontalIcon className="h-3.5 w-3.5" /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      <DropdownMenuItem onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/app/inbox?c=${conversation.id}#${m.id}`); toast.success("Message link copied"); }}><ExternalLinkIcon />Copy link</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => void openReceipts(m)}><EyeIcon />Read receipts</DropdownMenuItem>
                      {!m.system && <DropdownMenuItem onClick={() => onCreateTask(m)}><ListPlusIcon />Create task</DropdownMenuItem>}
                      {can("messages.use") && <DropdownMenuItem onClick={() => void actions.togglePin(m.id)}><PinIcon />{m.pinned ? "Unpin message" : "Pin message"}</DropdownMenuItem>}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild><Link to={`/app/tasks?conversation=${conversation.id}`}><ListChecksIcon />Linked tasks{conversationTaskCount ? ` (${conversationTaskCount})` : ""}</Link></DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          );
        })}
        {typingIndicator.length > 0 && (
          <p className="px-2 pt-1 text-xs italic text-muted-foreground" role="status">{typingIndicator.join(", ")} typing…</p>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t bg-background p-3">
        {replyTo && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-md border-l-2 border-primary/50 bg-muted/50 px-2 py-1.5 text-xs">
            <span className="min-w-0 truncate"><span className="font-medium">Replying to {replyTo.authorId === meId ? "yourself" : memberById(replyTo.authorId)?.name ?? "message"}: </span>{replyTo.body.slice(0, 120)}</span>
            <Button variant="ghost" size="icon" className="h-6 w-6" aria-label="Cancel reply" onClick={() => setReplyTo(null)}><XIcon className="h-3.5 w-3.5" /></Button>
          </div>
        )}
        {files.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {files.map((f) => (
              <span key={f} className="inline-flex items-center gap-1 rounded-md border bg-card px-2 py-1 text-xs">
                <PaperclipIcon className="h-3 w-3" />{f}
                <button onClick={() => setFiles((prev) => prev.filter((x) => x !== f))} aria-label={`Remove ${f}`}><XIcon className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
        )}
        {sendError && <p role="alert" className="mb-2 text-xs text-destructive">{sendError}</p>}
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1 rounded-lg border bg-card focus-within:border-primary/50">
            <Textarea
              value={draft}
              onChange={(e) => onDraftChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
              placeholder={`Message ${conversation.type === "direct" ? conversationTitle(conversation, meId) : `#${conversation.name}`}`}
              aria-label="Message"
              className="min-h-[44px] resize-none border-0 bg-transparent text-sm shadow-none focus-visible:ring-0"
              rows={1}
            />
            <div className="flex items-center gap-1 px-2 pb-1.5">
              <input ref={fileRef} type="file" className="hidden" multiple onChange={(e) => {
                const names = Array.from(e.target.files ?? []).map((f) => f.name);
                if (names.length) setFiles((prev) => [...new Set([...prev, ...names])]);
                e.target.value = "";
              }} />
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label="Attach file" onClick={() => fileRef.current?.click()}><PaperclipIcon className="h-3.5 w-3.5" /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Mention someone" onClick={() => setDraft((d) => `${d}@`)}><AtSignIcon className="h-3.5 w-3.5" /></Button>
              <span className="ml-1 hidden text-[11px] text-muted-foreground sm:inline">Enter to send · Shift+Enter for new line</span>
            </div>
          </div>
          <Button size="sm" onClick={() => void send()} disabled={sending || (!draft.trim() && files.length === 0)}>
            <SendIcon className="h-3.5 w-3.5" />Send
          </Button>
        </div>
      </div>

      <Dialog open={!!receiptsFor} onOpenChange={(open) => { if (!open) { setReceiptsFor(null); setReceipts(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Read receipts</DialogTitle>
            <DialogDescription>Who has seen this message. Updated live as teammates read the conversation.</DialogDescription>
          </DialogHeader>
          {receiptsLoading && <p className="text-sm text-muted-foreground">Loading receipts…</p>}
          {!receiptsLoading && !receipts && <p className="text-sm text-destructive">Could not load read receipts.</p>}
          {receipts && (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Read ({receipts.readers.length} of {receipts.totalMembers})</p>
                {receipts.readers.length === 0 ? <p className="text-sm text-muted-foreground">No one has read this message yet.</p> : (
                  <ul className="space-y-1.5">
                    {receipts.readers.map((r) => (
                      <li key={r.memberId} className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex items-center gap-2"><UserAvatar memberId={r.memberId} size="sm" />{r.memberId === meId ? "You" : r.name}</span>
                        <span className="text-xs text-muted-foreground">{fmtDate(r.readAt, "d MMM")} · {fmtTime(r.readAt)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {receipts.pending.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Not read yet ({receipts.pending.length})</p>
                  <ul className="space-y-1.5">
                    {receipts.pending.map((p) => (
                      <li key={p.memberId} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <UserAvatar memberId={p.memberId} size="sm" />{p.memberId === meId ? "You" : p.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
