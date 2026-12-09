"use client";

import { daysLeft, niceDate, yen } from "@/lib/dates";
import CalendarMenu from "./CalendarMenu";
import type { Deadline } from "@/lib/storage";

/** Saved deadlines (localStorage) with calendar export. */
export default function Deadlines({ items, onDone }: { items: Deadline[]; onDone: (id: string) => void }) {
  if (!items.length) return null;
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <section className="deadlines" id="deadlines" aria-labelledby="dl-h">
      <div className="mine-head">
        <h3 id="dl-h">Your deadlines <span className="muted light">· stored only in this browser</span></h3>
        {sorted.length > 1 && <CalendarMenu items={sorted} small align="right" label="Add all to calendar" />}
      </div>
      <ul>
        {sorted.map((x) => {
          const d = daysLeft(x.date);
          const urgent = x.action && d >= 0 && d <= 14;
          return (
            <li key={x.id}>
              <span>
                {x.type}{x.amount ? ` · ${yen(x.amount)}` : ""}
                <br />
                <b className={urgent ? "red" : ""}>{niceDate(x.date)} {d >= 0 ? `(${d === 0 ? "today" : `${d} day${d === 1 ? "" : "s"} left`})` : "(passed)"}</b>
                {x.own && <span className="muted small"> · your own date</span>}
              </span>
              <span className="row-acts">
                <CalendarMenu items={[x]} small align="right" />
                <button type="button" className="btn sm" onClick={() => onDone(x.id)} aria-label={`Mark ${x.type} as done`}>Done</button>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="note">Calendar events carry only the letter type, date and amount, with reminders 3 days and 1 day before.</p>
    </section>
  );
}
