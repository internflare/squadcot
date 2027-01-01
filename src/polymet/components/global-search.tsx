import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpenIcon, FolderKanbanIcon, ListChecksIcon, MessageSquareIcon, SearchIcon, UserIcon } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { docs } from "@/polymet/data/knowledge-data";
import { memberById } from "@/polymet/data/workspace-data";
import { conversations } from "@/polymet/data/messages-data";

/** Searches only records the current member is authorised to see. */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const ws = useWorkspace();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const convIds = new Set(ws.visibleConversations.map((c) => c.id));
  const messages = ws.messages.filter((m) => convIds.has(m.conversationId)).slice(-40);
  const visibleDocs = ws.can("knowledge.view") ? docs.filter((d) => d.status !== "archived" || ws.can("knowledge.manage")) : [];

  const go = (href: string) => {
    setOpen(false);
    navigate(href);
  };

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="h-9 w-full max-w-sm justify-start gap-2 bg-muted/40 px-3 font-normal text-muted-foreground shadow-none"
        aria-label="Search workspace"
      >
        <SearchIcon className="h-4 w-4" />
        <span className="hidden truncate sm:inline">Search projects, tasks, messages, docs…</span>
        <span className="sm:hidden">Search</span>
        <Kbd className="ml-auto hidden md:inline-flex">⌘K</Kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Search across your authorised workspace…" />
        <CommandList>
          <CommandEmpty>No results you have access to.</CommandEmpty>
          {ws.visibleProjects.length > 0 && (
            <CommandGroup heading="Projects">
              {ws.visibleProjects.map((p) => (
                <CommandItem key={p.id} value={`project ${p.name} ${p.key}`} onSelect={() => go(`/app/projects/${p.id}`)}>
                  <FolderKanbanIcon className="text-muted-foreground" /> {p.name}
                  <span className="ml-auto text-xs text-muted-foreground">{p.key}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading="Tasks">
            {ws.visibleTasks.slice(0, 30).map((t) => (
              <CommandItem key={t.id} value={`task ${t.key} ${t.title}`} onSelect={() => go(`/app/tasks/${t.id}`)}>
                <ListChecksIcon className="text-muted-foreground" /> <span className="truncate">{t.title}</span>
                <span className="ml-auto text-xs text-muted-foreground">{t.key}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Messages">
            {messages.map((m) => {
              const c = conversations.find((x) => x.id === m.conversationId);
              return (
                <CommandItem key={m.id} value={`message ${m.body} ${c?.name}`} onSelect={() => go(`/app/inbox?c=${m.conversationId}`)}>
                  <MessageSquareIcon className="text-muted-foreground" />
                  <span className="truncate">{m.body}</span>
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">{c?.type === "direct" ? c.name : `#${c?.name}`}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
          {visibleDocs.length > 0 && (
            <CommandGroup heading="Knowledge">
              {visibleDocs.map((d) => (
                <CommandItem key={d.id} value={`doc ${d.title} ${d.collection}`} onSelect={() => go(`/app/knowledge/documents?doc=${d.id}`)}>
                  <BookOpenIcon className="text-muted-foreground" /> {d.title}
                  <span className="ml-auto text-xs text-muted-foreground">{d.collection}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading="People">
            {ws.visibleMembers.filter((m) => m.status !== "removed").map((m) => (
              <CommandItem key={m.id} value={`person ${m.name} ${m.title}`} onSelect={() => go(`/app/people/${m.id}`)}>
                <UserIcon className="text-muted-foreground" /> {memberById(m.id)?.name}
                <span className="ml-auto text-xs text-muted-foreground">{m.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
