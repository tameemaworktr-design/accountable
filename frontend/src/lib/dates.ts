// Close and follow-up dates are plain dates such as "2026-12-22", which compare correctly as text.
// Times arrive in UTC and are shown in this computer's own time.
import { useEffect, useState } from "react";
import type { Deal } from "../api/types";
import { isOpen } from "./stages";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad = (number: number) => String(number).padStart(2, "0");
const dateOf = (moment: Date) => `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
const timeOf = (moment: Date) => `${moment.getHours()}:${pad(moment.getMinutes())}`;

export const today = () => dateOf(new Date());

/** Today's date, kept right when a page is left open past midnight. */
export function useToday(): string {
  const [date, setDate] = useState(today);
  useEffect(() => {
    const timer = setInterval(() => setDate(today()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return date;
}

export const isLate = (deal: Pick<Deal, "stage" | "close_date">, now: string) =>
  isOpen(deal.stage) && deal.close_date !== null && deal.close_date < now;

export function dueState(followUpDate: string, now: string): "overdue" | "today" | "upcoming" {
  if (followUpDate === now) return "today";
  return followUpDate < now ? "overdue" : "upcoming";
}

/** 22 Dec 2026 */
export function showDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** "2026-12" as Dec, or Dec 2026 */
export const showMonth = (month: string) => MONTHS[Number(month.slice(5)) - 1]!;
export const showMonthYear = (month: string) => `${showMonth(month)} ${month.slice(0, 4)}`;

/** Tuesday 22 December */
export function showLongDay(date: string): string {
  const moment = new Date(`${date}T12:00`);
  const part = (options: Intl.DateTimeFormatOptions) => moment.toLocaleDateString("en-US", options);
  return `${part({ weekday: "long" })} ${moment.getDate()} ${part({ month: "long" })}`;
}

/** "Today, 9:40", "Yesterday, 16:20", "18 Dec, 14:30", or with the year when it's another one */
export function showMoment(utc: string, now = new Date()): string {
  const moment = new Date(utc);
  const day = dateOf(moment);
  const yesterday = dateOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  if (day === dateOf(now)) return `Today, ${timeOf(moment)}`;
  if (day === yesterday) return `Yesterday, ${timeOf(moment)}`;
  const shown = `${moment.getDate()} ${MONTHS[moment.getMonth()]}`;
  return moment.getFullYear() === now.getFullYear()
    ? `${shown}, ${timeOf(moment)}`
    : `${shown} ${moment.getFullYear()}, ${timeOf(moment)}`;
}

/** Between UTC and the local value a date and time box uses, such as 2026-12-22T09:40. */
export function toLocalInput(utc: string | Date): string {
  const moment = new Date(utc);
  return `${dateOf(moment)}T${pad(moment.getHours())}:${pad(moment.getMinutes())}`;
}
export const fromLocalInput = (local: string) => new Date(local).toISOString();
