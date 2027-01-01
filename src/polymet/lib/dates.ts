import { differenceInCalendarDays, format, formatDistanceToNowStrict, isToday, isYesterday, parseISO } from "date-fns";

const BASE = new Date();
BASE.setHours(9, 0, 0, 0);

/** ISO date relative to today. `d(-2, 14, 30)` → two days ago, 14:30 local. */
export function d(offsetDays: number, hour = 9, minute = 0): string {
  const x = new Date(BASE);
  x.setDate(x.getDate() + offsetDays);
  x.setHours(hour, minute, 0, 0);
  return x.toISOString();
}

export const toDate = (iso: string) => parseISO(iso);

export function fmtDate(iso: string, pattern = "d MMM yyyy") {
  return format(parseISO(iso), pattern);
}

export function fmtShort(iso: string) {
  return format(parseISO(iso), "d MMM");
}

export function fmtTime(iso: string) {
  return format(parseISO(iso), "HH:mm");
}

export function fmtRelative(iso: string) {
  const dt = parseISO(iso);
  if (isToday(dt)) return format(dt, "HH:mm");
  if (isYesterday(dt)) return "Yesterday";
  return format(dt, "d MMM");
}

export function fromNow(iso: string) {
  return formatDistanceToNowStrict(parseISO(iso), { addSuffix: true });
}

export function daysUntil(iso: string) {
  return differenceInCalendarDays(parseISO(iso), new Date());
}

export function dueLabel(iso: string) {
  const n = daysUntil(iso);
  if (n < 0) return `${Math.abs(n)}d overdue`;
  if (n === 0) return "Due today";
  if (n === 1) return "Due tomorrow";
  return `Due ${fmtShort(iso)}`;
}

export const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
