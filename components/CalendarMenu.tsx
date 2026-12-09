"use client";

import { useEffect, useRef } from "react";
import { downloadIcs, googleCalendarUrl, type CalItem } from "@/lib/calendar";

/**
 * One "Add to calendar" button that opens a small menu (Google Calendar, or an .ics file
 * for Apple Calendar / Outlook / Android). Built on <details> so it works with keyboard
 * and screen readers. Closes on outside click, after a choice, or with Escape.
 */
export default function CalendarMenu({ items, small, align = "left", label = "Add to calendar" }: { items: CalItem[]; small?: boolean; align?: "left" | "right"; label?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const d = ref.current;
      if (d?.open && !d.contains(e.target as Node)) d.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      const d = ref.current;
      if (e.key === "Escape" && d?.open) {
        d.open = false;
        d.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const close = () => { if (ref.current) ref.current.open = false; };
  if (!items.length) return null;

  return (
    <details className="calmenu" ref={ref}>
      <summary className={`btn${small ? " sm" : ""}`}>{label}</summary>
      <div className={`menu${align === "right" ? " right" : ""}`}>
        {items.length === 1 && (
          <a href={googleCalendarUrl(items[0])} target="_blank" rel="noopener noreferrer" onClick={close}>Google Calendar</a>
        )}
        <button type="button" onClick={() => { downloadIcs(items); close(); }}>
          {items.length === 1 ? "Apple or Outlook (.ics file)" : `All ${items.length} deadlines (.ics file)`}
        </button>
      </div>
    </details>
  );
}
