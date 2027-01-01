import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AtSignIcon, BellIcon, CalendarClockIcon, CheckCheckIcon, ClipboardCheckIcon, FileTextIcon, HandshakeIcon,
  LockIcon, MailIcon, ReplyIcon, SendIcon, UserPlusIcon, UserCheckIcon, type LucideIcon,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { actions, useWorkspace } from "@/polymet/lib/workspace-store";
import { fromNow } from "@/polymet/lib/dates";
import { EmptyState } from "@/polymet/components/shared";
import type { NotificationKind } from "@/polymet/lib/types";

const ICON: Record<NotificationKind, LucideIcon> = {
  mention: AtSignIcon, reply: ReplyIcon, assignment: UserCheckIcon, deadline: CalendarClockIcon,
  submission: SendIcon, approval: ClipboardCheckIcon, report: FileTextIcon, membership: UserPlusIcon,
  handover: HandshakeIcon, invitation: MailIcon,
};

export function NotificationCenter() {
  const { notifications, unreadCount } = useWorkspace();
  const [tab, setTab] = useState("all");
  const [open, setOpen] = useState(false);
  const list = notifications.filter((n) => (tab === "unread" ? !n.read : tab === "mentions" ? n.kind === "mention" || n.kind === "reply" : true));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications, ${unreadCount} unread`}>
          <BellIcon className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">{unreadCount}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[22rem] p-0 sm:w-96">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">{unreadCount} unread</p>
          </div>
          <Button variant="ghost" size="sm" onClick={actions.markAllRead} disabled={!unreadCount}>
            <CheckCheckIcon className="h-3.5 w-3.5" /> Mark all read
          </Button>
        </div>
        <div className="border-b px-3 py-2">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="h-8">
              <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
              <TabsTrigger value="unread" className="text-xs">Unread</TabsTrigger>
              <TabsTrigger value="mentions" className="text-xs">Mentions</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div className="max-h-[26rem] overflow-y-auto">
          {list.length === 0 ? (
            <EmptyState icon={BellIcon} title="You're all caught up" className="m-3 border-0" />
          ) : (
            list.map((n) => {
              const Icon = n.confidential ? LockIcon : ICON[n.kind];
              return (
                <Link
                  key={n.id}
                  to={n.href}
                  onClick={() => { actions.markRead(n.id); setOpen(false); }}
                  className={cn("flex gap-3 border-b px-4 py-3 last:border-0 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none", !n.read && "bg-orange-50/50 dark:bg-orange-950/20")}
                >
                  <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full", n.read ? "bg-muted text-muted-foreground" : "bg-primary/15 text-orange-700 dark:text-orange-300")}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium leading-snug">{n.title}</span>
                    <span className={cn("block truncate text-xs text-muted-foreground", n.confidential && "italic")}>{n.body}</span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">{fromNow(n.at)}</span>
                  </span>
                  {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                </Link>
              );
            })
          )}
        </div>
        <div className="border-t p-2">
          <Button variant="ghost" size="sm" className="w-full" asChild>
            <Link to="/app/settings/notifications" onClick={() => setOpen(false)}>Notification preferences</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
