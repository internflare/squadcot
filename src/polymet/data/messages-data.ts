import type { Conversation, Message } from "@/polymet/lib/types";

/** Live inbox data, hydrated from squadcot-service. */
export const conversations: Conversation[] = [];
export const seedMessages: Message[] = [];

export function syncMessageData(next: { conversations?: Conversation[]; messages?: Message[] }) {
  if (next.conversations) { conversations.length = 0; conversations.push(...next.conversations); }
  if (next.messages) { seedMessages.length = 0; seedMessages.push(...next.messages); }
}

export function setConversationMessages(conversationId: string, messages: Message[]) {
  for (let index = seedMessages.length - 1; index >= 0; index -= 1) {
    if (seedMessages[index].conversationId === conversationId) seedMessages.splice(index, 1);
  }
  seedMessages.push(...messages);
  seedMessages.sort((a, b) => a.sentAt.localeCompare(b.sentAt));
}
