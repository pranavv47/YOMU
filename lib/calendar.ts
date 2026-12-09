/**
 * Calendar export. Events carry only the letter type, date and amount; never a name or address.
 * - Google Calendar: a prefilled "create event" link.
 * - Apple Calendar / Outlook / Android: an .ics file with reminders 3 days and 1 day before.
 */
import { compact, nextDayCompact, yen } from "./dates";

/** own = a date the reader picked because the letter has no deadline. */
export type CalItem = { type: string; date: string; amount: number; action: boolean; own?: boolean };

export const eventTitle = (x: CalItem) =>
  x.own ? `My deadline: ${x.type}` : x.action ? (x.amount ? `Pay ${yen(x.amount)}: ${x.type}` : `Deadline: ${x.type}`) : `${x.type} (optional, last day)`;

const eventDetails = (x: CalItem) =>
  `${x.type}. ${x.own ? "A date you chose; the letter has no deadline." : x.action ? "Action needed by this date." : "Optional; nothing happens if you skip it."} Check the letter for details. Added from Yomu.`;

export function googleCalendarUrl(x: CalItem): string {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: eventTitle(x),
    dates: `${compact(x.date)}/${nextDayCompact(x.date)}`,
    details: eventDetails(x)
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

const esc = (s: string) => s.replace(/[\\;,]/g, (m) => "\\" + m).replace(/\r?\n/g, "\\n");

/** Lines longer than 75 octets must be folded (RFC 5545). */
const fold = (line: string) => {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > 74) { out.push(cur); cur = " " + ch; } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n");
};

export function buildIcs(items: CalItem[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const events = items.flatMap((x, i) => {
    const title = esc(eventTitle(x));
    const alarm = (trigger: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, `TRIGGER:${trigger}`, "END:VALARM"];
    return [
      "BEGIN:VEVENT",
      `UID:yomu-${compact(x.date)}-${i}-${Math.random().toString(36).slice(2, 10)}@yomu.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(x.date)}`,
      `DTEND;VALUE=DATE:${nextDayCompact(x.date)}`,
      `SUMMARY:${title}`,
      `DESCRIPTION:${esc(eventDetails(x))}`,
      "TRANSP:TRANSPARENT",
      ...alarm("-P3D"),
      ...alarm("-P1D"),
      "END:VEVENT"
    ];
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Team CTRL//Yomu//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...events, "END:VCALENDAR"]
    .map(fold).join("\r\n") + "\r\n";
}

export function downloadIcs(items: CalItem[]): void {
  if (!items.length) return;
  const slug = items.length > 1 ? "deadlines" : items[0].type.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + items[0].date;
  const url = URL.createObjectURL(new Blob([buildIcs(items)], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `yomu-${slug}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
