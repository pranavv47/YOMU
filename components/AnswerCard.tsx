"use client";

import { useState, type ReactNode } from "react";
import { daysLeft, niceDate, withYear, yen } from "@/lib/dates";
import type { CalItem } from "@/lib/calendar";
import CalendarMenu from "./CalendarMenu";
import type { LetterResult, Progress } from "@/lib/types";

type Props = {
  result: LetterResult;
  progress: Progress;
  activeKey: string | null;
  onFact: (key: string) => void;
  onToggleStep: (index: number, done: boolean) => void;
  onSetOwnDeadline: (date: string | null) => void;
  onSetYear?: (year: number) => void;
  onSaveDeadline: (item: CalItem) => void;
  onCopy: (text: string) => void;
  /** Uploads only: retake a hard-to-read photo, add a missing page, ask to keep the letter. */
  onRetake?: () => void;
  onAddPage?: () => void;
  canAddPage?: boolean;
  keepPrompt?: ReactNode;
  topNotice?: ReactNode;
};

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * "Action needed" is about the steps, not the deadline:
 * it counts the steps and how many the reader has ticked off.
 * The deadline (from the letter or the reader's own) only sets the colour.
 */
function Status({ r, p, due }: { r: LetterResult; p: Progress; due: string | null }) {
  if (!r.isLetter) return null;
  if (!r.action) return <span className="status ok">No action needed</span>;
  const n = r.steps.length;
  const done = r.steps.filter((_, i) => p.done[i]).length;
  if (n > 0 && done >= n) return <span className="status ok">All {n} steps done</span>;
  const d = due ? daysLeft(due) : null;
  if (d !== null && d < 0) return <span className="status red">Action needed · deadline passed</span>;
  const tone = d !== null && d <= 14 ? "red" : "amber";
  return <span className={`status ${tone}`}>Action needed · {done ? `${done} of ${n} steps done` : `${n} step${n === 1 ? "" : "s"}`}</span>;
}

/**
 * Shown only when no deadline was found: the reader may pick their own date.
 * For photos Yomu cannot know the letter has no deadline (it may be on another page
 * or the payment slip), so it says "found in this photo", never "on this letter".
 */
function OwnDeadline({ own, onSet, photos }: { own: string | null; onSet: (d: string | null) => void; photos: number }) {
  const [draft, setDraft] = useState("");
  if (own) {
    const d = daysLeft(own);
    return (
      <div className="own">
        <b>Your deadline: {niceDate(own)}</b> <span className="muted">({d >= 0 ? `${d} day${d === 1 ? "" : "s"} left` : "passed"})</span>
        <br />
        <span className="muted small">You set this date. It is not on the letter.</span>{" "}
        <button type="button" className="link" onClick={() => onSet(null)}>Change or remove</button>
      </div>
    );
  }
  return (
    <div className="own">
      {photos > 0 ? (
        <>
          <b>No deadline found in {photos > 1 ? "these photos" : "this photo"}.</b>{" "}
          <span className="muted">Check the other pages and any payment slip (納付書) first. If there is really no deadline, pick your own date for a reminder.</span>
        </>
      ) : (
        <>
          <b>No deadline on this letter.</b> <span className="muted">Pick your own date to get a reminder.</span>
        </>
      )}
      <form className="own-row" onSubmit={(e) => { e.preventDefault(); if (draft) onSet(draft); }}>
        <input type="date" value={draft} min={todayIso()} onChange={(e) => setDraft(e.target.value)} aria-label="Your own deadline" required />
        <button type="submit" className="btn" disabled={!draft}>Set my deadline</button>
      </form>
    </div>
  );
}

/** The action card: answer, step checklist, facts tied to the letter, deadline, and what to do next. */
export default function AnswerCard({ result: r, progress: p, activeKey, onFact, onToggleStep, onSetOwnDeadline, onSaveDeadline, onCopy, onRetake, onAddPage, canAddPage, keepPrompt, topNotice, onSetYear }: Props) {
  const upload = r.source === "upload";
  const photos = upload ? r.pages?.length ?? 1 : 0;
  const unclear = upload && r.isLetter && (r.unreadable.length > 0 || r.facts.some((f) => f.check));
  const missingPages = upload && r.isLetter && !!r.morePages && !!canAddPage;
  // The letter's deadline, in the year the user chose if the letter prints none (Loop 3).
  const letterDeadline = r.deadline && r.yearAssumed && p.year ? withYear(r.deadline, p.year) : r.deadline;
  const due = letterDeadline ?? p.own;
  const cal: CalItem | null = due ? { type: r.type, date: due, amount: r.amountYen ?? 0, action: r.action, own: !r.deadline } : null;
  const autoYear = r.deadline ? Number(r.deadline.slice(0, 4)) : 0;
  const shownYear = letterDeadline ? Number(letterDeadline.slice(0, 4)) : 0;
  const done = r.steps.filter((_, i) => p.done[i]).length;
  const summary = [
    r.type + (r.jpTitle ? ` (${r.jpTitle})` : ""),
    r.verdict,
    ...r.steps.map((s, i) => `Step ${i + 1}: ${s}`),
    letterDeadline ? `Deadline: ${letterDeadline}${r.yearAssumed ? " (year not printed on the letter)" : ""}` : p.own ? `My deadline: ${p.own}` : "",
    r.amountYen ? `Amount: ${yen(r.amountYen)}` : ""
  ].filter(Boolean).join("\n");

  return (
    <article className="card" aria-live="polite">
      <div className="top">
        <div className="kind">
          <span>{r.type}</span>
          {r.jpTitle && <span className="jp tag" lang="ja">{r.jpTitle}</span>}
        </div>
        <h2 className="verdict">{r.verdict}</h2>
        <Status r={r} p={p} due={due} />
        {r.plain && <p className="plain">{r.plain}</p>}
      </div>

      {r.yearAssumed && r.deadline && (
        <div className="notice">
          <b>The year isn’t printed next to this deadline.</b> Yomu assumed {shownYear}
          {shownYear === autoYear ? `, the next ${niceDate(r.deadline).replace(/,? \d{4}$/, "")}` : ""}. Check the date the letter was sent if you’re unsure.
          <div className="years" role="group" aria-label="Deadline year">
            {[autoYear - 1, autoYear, autoYear + 1].map((y) => (
              <button key={y} type="button" aria-pressed={y === shownYear} onClick={() => onSetYear?.(y)}>{y}</button>
            ))}
          </div>
        </div>
      )}
      {r.mixedWarning && (
        <div className="notice"><b>These pages may be from different letters.</b> Check that the deadline and amount belong to the same letter.</div>
      )}
      {topNotice}
      {unclear && onRetake && (
        <div className="notice">
          <b>Some parts were hard to read.</b> A clearer photo gives a safer answer: flat, bright, whole page in the frame.
          <div className="notice-row"><button type="button" className="btn" onClick={onRetake}>Retake photo</button></div>
        </div>
      )}
      {missingPages && onAddPage && (
        <div className="notice">
          <b>This letter seems to have more pages or a payment slip.</b> Add photos of them and read the letter again for a complete answer.
          <div className="notice-row"><button type="button" className="btn" onClick={onAddPage}>Add pages</button></div>
        </div>
      )}

      {r.steps.length > 0 && (
        <div className="todo">
          <h3>
            {r.action ? "What you need to do" : "If you want to act"}
            <span>{done} of {r.steps.length} done</span>
          </h3>
          <ol>
            {r.steps.map((s, i) => (
              <li key={i} className={p.done[i] ? "done" : ""}>
                <label>
                  <input type="checkbox" checked={!!p.done[i]} onChange={(e) => onToggleStep(i, e.target.checked)} />
                  <span className="n">Step {i + 1}</span>
                  <span className="t">{s}</span>
                </label>
              </li>
            ))}
          </ol>
        </div>
      )}

      {r.facts.length > 0 && (
        <ul className="facts">
          {r.facts.map((f) => {
            const locatable = upload ? !!f.box : true;
            const left = f.key === "deadline" && letterDeadline ? daysLeft(letterDeadline) : null;
            const value = f.key === "deadline" && letterDeadline && r.yearAssumed ? niceDate(letterDeadline) : f.value;
            return (
              <li key={f.key}>
                <button type="button" data-fact={f.key} className={activeKey === f.key ? "on" : ""} disabled={!locatable} onClick={() => onFact(f.key)} aria-pressed={activeKey === f.key}>
                  <span className="k">{f.label}</span>
                  <span className="v">
                    {value}
                    {left !== null && <span className="dl">{left < 0 ? "Passed" : left === 0 ? "Today" : `${left} day${left === 1 ? "" : "s"} left`}</span>}
                    {f.quote && <small>On the letter: <span className="jp" lang="ja">{f.quote}</span></small>}
                  </span>
                  {f.check ? <span className="check">Check</span> : locatable ? <span className="see">{upload ? "Show" : "See on letter"}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {r.isLetter && !r.deadline && <OwnDeadline own={p.own} onSet={onSetOwnDeadline} photos={photos} />}

      {r.action && due && daysLeft(due) < 0 && done < r.steps.length && (
        <p className="overdue">
          <b>The deadline has passed.</b> Do the steps as soon as you can. If you are unsure what to do now, call the office on the letter; late fees may apply.
        </p>
      )}
      {r.ifMissed && <p className="miss"><b>If you miss it:</b> {r.ifMissed}</p>}
      {r.needsPro && (
        <p className="safety">
          <b>Ask a professional.</b> {r.proReason || "This looks like a visa, legal or medical letter."} Use Yomu to understand it, then check with your city office, school, employer or a qualified expert.
        </p>
      )}
      {r.unreadable.length > 0 && (
        <p className="safety"><b>Couldn’t read clearly:</b> {r.unreadable.join("; ")}. Check these parts yourself.</p>
      )}

      {r.isLetter && (
        <div className="actions">
          {cal && <button type="button" className="btn pri" onClick={() => onSaveDeadline(cal)}>Save deadline</button>}
          {cal && <CalendarMenu items={[cal]} />}
          <button type="button" className="link" onClick={() => onCopy(summary)}>Copy summary</button>
          {upload && canAddPage && !missingPages && onAddPage && <button type="button" className="link" onClick={onAddPage}>Add or change pages</button>}
        </div>
      )}
      {keepPrompt}
      <p className="note card-note">
        {upload
          ? "Read by AI from your photo. Boxes show roughly where each fact is. Check the deadline and amount against the letter before you pay."
          : "Sample letter from a made-up city. Tap a fact to see where it is on the letter."}
      </p>
    </article>
  );
}
