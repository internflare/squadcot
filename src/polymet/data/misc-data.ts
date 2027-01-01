import type { AppNotification, CalendarEvent, PaymentRecord } from "@/polymet/lib/types";

/** Live notifications, calendar events and compensation records, hydrated from squadcot-service. */
export const seedNotifications: AppNotification[] = [];
export const extraEvents: CalendarEvent[] = [];
export const paymentRecords: PaymentRecord[] = [];

export function syncMiscData(next: { notifications?: AppNotification[]; calendarEvents?: CalendarEvent[]; paymentRecords?: PaymentRecord[] }) {
  if (next.notifications) { seedNotifications.length = 0; seedNotifications.push(...next.notifications); }
  if (next.calendarEvents) { extraEvents.length = 0; extraEvents.push(...next.calendarEvents); }
  if (next.paymentRecords) { paymentRecords.length = 0; paymentRecords.push(...next.paymentRecords); }
}
