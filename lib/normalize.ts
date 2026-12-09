import { checkDeadline, hasYear, isValidDay, nextYearFor, niceDate, todayInJapan, yen } from "./dates";
import type { RawReading } from "./prompt";
import type { Box, Fact, LetterResult } from "./types";

const str = (v: unknown, max = 400): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const strList = (v: unknown, n: number, max = 200): string[] =>
  Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : [];

type Size = { width: number; height: number };

/**
 * Letters found in the photos (0-based indexes). Only returned when there are 2+ valid groups:
 * page numbers in range, each photo in one group, no empty groups. Otherwise undefined.
 */
export function letterGroups(raw: unknown, photoCount: number): { type: string; pages: number[] }[] | undefined {
  if (!Array.isArray(raw) || photoCount < 2) return undefined;
  const seen = new Set<number>();
  const out: { type: string; pages: number[] }[] = [];
  for (const g of raw) {
    const nums = Array.isArray(g?.pages) ? [...new Set((g.pages as unknown[]).map(Number))] : [];
    const pages = nums.filter((n) => Number.isInteger(n) && n >= 1 && n <= photoCount && !seen.has(n)).sort((a, b) => a - b);
    if (!pages.length) continue;
    pages.forEach((n) => seen.add(n));
    out.push({ type: str(g?.type_en, 60) || "Letter", pages: pages.map((n) => n - 1) });
  }
  return out.length >= 2 ? out : undefined;
}

/** Box on a given photo (page is 1-based from the AI). Falls back to the first photo when no page is given. */
export function toPageBox(v: unknown, page: unknown, sizes: Size[]): Box | undefined {
  const n = Number.isInteger(page) && (page as number) >= 1 && (page as number) <= sizes.length ? (page as number) - 1 : sizes.length === 1 ? 0 : -1;
  if (n < 0) return undefined;
  const b = toBox(v, sizes[n].width, sizes[n].height);
  return b ? { ...b, page: n } : undefined;
}

/** Accept a box only if it is a real rectangle inside the image. */
export function toBox(v: unknown, w: number, h: number): Box | undefined {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => Number.isFinite(n))) return undefined;
  let [x0, y0, x1, y1] = v.map(Number);
  if (x1 <= x0 || y1 <= y0) return undefined;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w, x1); y1 = Math.min(h, y1);
  if (x1 - x0 < 4 || y1 - y0 < 4 || x0 >= w || y0 >= h) return undefined;
  return { x0, y0, x1, y1 };
}

/**
 * Turn Claude's raw reading into the card shown to the user.
 * Rule from the PRD: no deadline or amount is ever shown as fact unless it is tied
 * to text on the letter. Anything unconfirmed becomes "Check".
 */
export function normalizeReading(raw: Partial<RawReading>, imgs: Size | Size[], today: string = todayInJapan()): LetterResult {
  const sizes = Array.isArray(imgs) ? imgs : [imgs];
  const isLetter = raw.is_letter !== false;
  const d = raw.deadline ?? { found: false, date: "", quote: "", box: [] };
  const a = raw.amount ?? { found: false, yen: 0, quote: "", box: [] };

  const dQuote = str(d.quote, 120);
  // Loop 6: check the AI's date against the dates in the Japanese it quoted (e.g. 令和8年 converted to the wrong year).
  const checked = !!d.found && isValidDay(d.date) && dQuote.length > 0 ? checkDeadline(d.date, dQuote) : null;
  const dateFixed = checked !== null && checked !== d.date;
  const deadlineOk = checked !== null;
  // Loop 3: if the letter prints no year next to the deadline, don't trust the AI's year:
  // use the next such date, and let the user change the year in the card.
  const yearAssumed = deadlineOk && !hasYear(dQuote);
  const deadlineDate = !checked ? "" : yearAssumed ? `${nextYearFor(checked, today)}${checked.slice(4)}` : checked;
  const aQuote = str(a.quote, 120);
  const amountOk = !!a.found && Number.isInteger(a.yen) && a.yen >= 0 && a.yen < 100_000_000 && aQuote.length > 0;

  const type = str(raw.type_en, 60) || "Letter";
  const jpTitle = str(raw.jp_title, 80);
  const from = str(raw.sender_en, 80);

  // Deadline and amount rows appear only when the letter contains them.
  // If the letter has no deadline, the reader can pick their own date in the card.
  const facts: Fact[] = [{ key: "kind", label: "What it is", value: type, quote: jpTitle || undefined }];
  if (deadlineOk) facts.push({ key: "deadline", label: "Deadline", value: niceDate(deadlineDate), quote: dQuote, box: toPageBox(d.box, d.page, sizes) });
  else if (d.found) facts.push({ key: "deadline", label: "Deadline", value: "Not confirmed", check: true });
  if (amountOk) facts.push({ key: "amount", label: "Amount", value: a.yen === 0 ? "Free" : yen(a.yen), quote: aQuote, box: toPageBox(a.box, a.page, sizes) });
  else if (a.found) facts.push({ key: "amount", label: "Amount", value: "Not confirmed", check: true });
  facts.push({ key: "from", label: "From", value: from || "Not printed" });

  const steps = strList(raw.steps, 6);

  let verdict = str(raw.verdict, 120) || "Yomu couldn’t work out this letter.";
  // If the AI named a deadline or amount we could not confirm, don't let the verdict state it as fact.
  if (raw.action_required && (!deadlineOk && d.found || !amountOk && a.found)) {
    verdict = "Action may be needed. Check the deadline and amount on the letter.";
  } else if (raw.action_required && dateFixed) {
    // The AI's verdict was written with its wrong date: rebuild it from the corrected one.
    const due = yearAssumed ? niceDate(deadlineDate).replace(/,? \d{4}$/, "") : niceDate(deadlineDate);
    verdict = amountOk && a.yen > 0 ? `Pay ${yen(a.yen)} by ${due}.` : `Do the steps below by ${due}.`;
  }

  return {
    source: "upload",
    isLetter,
    type,
    jpTitle,
    from,
    plain: str(raw.plain_meaning, 240),
    action: !!raw.action_required && steps.length > 0,
    verdict,
    deadline: deadlineOk ? deadlineDate : null,
    yearAssumed: yearAssumed || undefined,
    amountYen: amountOk ? a.yen : null,
    steps,
    ifMissed: str(raw.if_missed, 240),
    needsPro: !!raw.needs_professional,
    proReason: str(raw.professional_reason, 200),
    unreadable: strList(raw.unreadable_parts, 4),
    facts: isLetter ? facts : [],
    morePages: isLetter && !!raw.more_pages,
    split: isLetter ? letterGroups(raw.letters, sizes.length) : undefined,
    pages: sizes
  };
}
