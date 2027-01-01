import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "@/lib/api-client";
import type { AppNotification, Conversation, Message, Task } from "@/polymet/lib/types";

/**
 * Live updates from websocket-service (proxied by the gateway on /socket.io). The socket carries
 * change notifications only; the REST response stays the source of truth, so a missed or
 * duplicated event can never corrupt state — the store simply merges the pushed record.
 */
export type RealtimeHandlers = {
  onNotification?: (notification: AppNotification) => void;
  onMessage?: (message: Message) => void;
  onRead?: (payload: { conversationId: string; memberId: string; messageIds: string[]; readAt: string }) => void;
  onConversation?: (conversation: Conversation) => void;
  onTask?: (task: Task) => void;
  onTyping?: (payload: { conversationId: string; memberId: string; typing: boolean }) => void;
  onPresence?: (payload: { memberIds: string[] }) => void;
};

type ServerEvent = { type: string; payload: Record<string, unknown>; occurredAt?: string };

let socket: Socket | null = null;
let currentWorkspaceId = "";

export function connectRealtime(workspaceId: string, handlers: RealtimeHandlers): () => void {
  if (socket) {
    socket.close();
    socket = null;
  }
  currentWorkspaceId = workspaceId;
  const active = io(API_BASE_URL, {
    withCredentials: true,
    transports: ["websocket", "polling"],
    autoConnect: false,
  });
  socket = active;

  active.on("connect", () => {
    active.emit("workspace:join", { workspaceId }, (ack: { ok?: boolean } | undefined) => {
      // Membership revoked or workspace switched: drop the socket; the next REST call surfaces 403.
      if (!ack?.ok) active.close();
    });
  });

  const route = (event: ServerEvent) => {
    if (!event || typeof event.type !== "string") return;
    const payload = event.payload ?? {};
    switch (event.type) {
      case "notification.created":
        if (payload.notification) handlers.onNotification?.(payload.notification as AppNotification);
        break;
      case "message.created":
      case "message.updated":
        if (payload.message) handlers.onMessage?.(payload.message as Message);
        break;
      case "message.read":
        if (payload.conversationId && payload.memberId && Array.isArray(payload.messageIds)) {
          handlers.onRead?.({
            conversationId: String(payload.conversationId),
            memberId: String(payload.memberId),
            messageIds: payload.messageIds.map(String),
            readAt: String(payload.readAt ?? new Date().toISOString()),
          });
        }
        break;
      case "conversation.created":
        if (payload.conversation) handlers.onConversation?.(payload.conversation as Conversation);
        break;
      case "task.updated":
        if (payload.task) handlers.onTask?.(payload.task as Task);
        break;
      default:
        break;
    }
  };

  for (const name of ["notification.created", "message.created", "message.updated", "message.read", "conversation.created", "task.updated", "report.updated"]) {
    active.on(name, route);
  }
  active.on("typing", (payload: { conversationId?: string; memberId?: string; typing?: boolean }) => {
    if (payload?.conversationId && payload?.memberId) {
      handlers.onTyping?.({ conversationId: payload.conversationId, memberId: payload.memberId, typing: Boolean(payload.typing) });
    }
  });
  active.on("presence:update", (payload: { memberIds?: string[] }) => {
    if (Array.isArray(payload?.memberIds)) handlers.onPresence?.({ memberIds: payload.memberIds });
  });

  active.connect();
  return () => {
    active.removeAllListeners();
    active.close();
    if (socket === active) socket = null;
  };
}

export function sendTyping(conversationId: string, typing: boolean): void {
  if (!socket?.connected || !currentWorkspaceId) return;
  socket.emit("typing", { workspaceId: currentWorkspaceId, conversationId, typing });
}
