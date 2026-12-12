const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar day as YYYY-MM-DD. */
export function toDay(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isDay(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

function utc(s: string): number {
  const [y, m, d] = s.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = new Date(utc(s) + n * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Whole days from b to a (a - b). */
export function diffDays(a: string, b: string): number {
  return Math.round((utc(a) - utc(b)) / 86_400_000);
}

export function weekday(s: string): number {
  return new Date(utc(s)).getUTCDay();
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const weekdayName = (i: number) => WEEKDAYS[i];

export function formatDay(s: string, style: "short" | "long" | "weekday" = "short"): string {
  const d = new Date(utc(s));
  if (style === "weekday") return new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(d);
  if (style === "long")
    return new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(d);
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
}

export function relativeDue(due: string, today: string): string {
  const n = diffDays(due, today);
  if (n === 0) return "Due today";
  if (n === 1) return "Due tomorrow";
  if (n > 1 && n < 7) return `Due ${formatDay(due, "weekday")}, in ${n} days`;
  if (n >= 7) return `Due ${formatDay(due)}`;
  if (n === -1) return "1 day overdue";
  return `${-n} days overdue`;
}

export function formatMinutes(m: number): string {
  const r = Math.max(0, Math.round(m));
  if (r < 60) return `${r} min`;
  const h = Math.floor(r / 60);
  const rest = r % 60;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}

export function greeting(d: Date = new Date()): string {
  const h = d.getHours();
  if (h < 5) return "Still up";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}
