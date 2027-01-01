import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const pkr = (n: number) =>
  new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(n);

export const day = (d: string | Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "2-digit", month: "short", year: "numeric" }).format(new Date(d));
export const dayTime = (d: string | Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(d));
/** A moment as a date-and-time box shows it (YYYY-MM-DDTHH:MM), in Pakistan time. */
export const localTime = (d?: string | Date | null) =>
  d ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Karachi", dateStyle: "short", timeStyle: "short" }).format(new Date(d)).replace(" ", "T") : "";
/** YYYY-MM-DD in Pakistan time, optionally some days ago. */
export const isoDay = (daysAgo = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date(Date.now() - daysAgo * 864e5));
/** One embedded PostgREST row, whether it arrives as an object or a one-item array. */
export const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined));
