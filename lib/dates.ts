/** Date helpers. All dates are plain calendar days ("YYYY-MM-DD"), never times. */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDay(s: unknown): s is string {
  if (typeof s !== "string") return false;
  const m = ISO.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d && y >= 2000 && y <= 2100;
}

/** Parse "YYYY-MM-DD" as a local calendar day (never as UTC). */
export function parseDay(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayLocal(): Date {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

/** Today's date in Japan as "YYYY-MM-DD" (used by the server when prompting the AI). */
export function todayInJapan(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function daysLeft(day: string): number {
  return Math.round((parseDay(day).getTime() - todayLocal().getTime()) / 864e5);
}

export function niceDate(day: string): string {
  return parseDay(day).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
}

export function compact(day: string): string {
  return day.replaceAll("-", "");
}

export function nextDayCompact(day: string): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Loop 3: does the Japanese text the deadline was read from print a year?
 * Era years (令和9年, 令和元年, 令和9.1.31), western years (2027年, 2027/1/31), R9.1.31 and YY/MM/DD count.
 */
export function hasYear(quote: string): boolean {
  const q = quote.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
  return (
    /(令和|平成|昭和)\s*(元|\d{1,2})/.test(q) ||
    /(19|20)\d{2}\s*[年/.\-]/.test(q) ||
    /\bR\s*\d{1,2}\s*[./年]/i.test(q) ||
    /(^|[^\d])\d{2}\s*\/\s*\d{1,2}\s*\/\s*\d{1,2}/.test(q)
  );
}

/**
 * Loop 3: for a deadline printed without a year, the year of the next such date that is not
 * more than a month in the past (today = "YYYY-MM-DD", today in Japan on the server).
 */
export function nextYearFor(day: string, today: string): number {
  const ty = Number(today.slice(0, 4));
  const from = parseDay(today);
  from.setDate(from.getDate() - 31);
  const md = day.slice(5);
  for (let y = ty - 1; y <= ty + 4; y++) { // up to 4 years ahead so 2月29日 finds the next leap year
    const cand = `${y}-${md}`;
    if (isValidDay(cand) && parseDay(cand) >= from) return y;
  }
  return Number(day.slice(0, 4));
}

/**
 * Loop 6: the Japanese text the deadline was quoted from is the evidence. All dates in it:
 * era years (令和/平成/昭和 or R/H/S, 元年), western years, and month-day only (given aiYear),
 * full-width digits allowed. "YYYY-MM-DD", no duplicates.
 */
const ERA: Record<string, number> = { "令和": 2018, "平成": 1988, "昭和": 1925, r: 2018, h: 1988, s: 1925 };
const pad2 = (n: string | number) => String(n).padStart(2, "0");
export function quoteDates(quote: string, aiYear: number): string[] {
  let q = quote.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
  const out: string[] = [];
  const add = (y: number, m: string, d: string) => { const s = `${y}-${pad2(m)}-${pad2(d)}`; if (isValidDay(s)) out.push(s); };
  q = q.replace(/(令和|平成|昭和|\b[RHS])\s*(元|\d{1,2})\s*[年./]\s*(\d{1,2})\s*[月./]\s*(\d{1,2})\s*日?/gi, (_, e: string, n: string, m: string, d: string) => {
    add(ERA[e.length > 1 ? e : e.toLowerCase()] + (n === "元" ? 1 : Number(n)), m, d); return " ";
  });
  q = q.replace(/((?:19|20)\d{2})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})\s*日?/g, (_, y: string, m: string, d: string) => { add(Number(y), m, d); return " "; });
  q.replace(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/g, (_, m: string, d: string) => {
    // 2月29日 with no year: keep it even if the AI's year isn't a leap year (the next-year rule fixes the year)
    if (Number(m) === 2 && Number(d) === 29) out.push(`${aiYear}-02-29`); else add(aiYear, m, d);
    return " ";
  });
  return [...new Set(out)];
}

/** The deadline to use: the AI's if the quote agrees (or has no readable date), the quote's if it has exactly one, else null (not confirmed). */
export function checkDeadline(date: string, quote: string): string | null {
  const found = quoteDates(quote, Number(date.slice(0, 4)));
  if (!found.length || found.includes(date)) return date;
  return found.length === 1 ? found[0] : null;
}

/** The same date in another year (for the "year not printed" chooser). */
export const withYear = (day: string, year: number) => `${year}${day.slice(4)}`;

export const yen = (n: number) => "¥" + Math.round(n).toLocaleString("en-US");
