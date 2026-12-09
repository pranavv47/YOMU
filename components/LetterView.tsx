"use client";

import { useEffect, useMemo, useRef } from "react";
import type { Box } from "@/lib/types";

export type Photo = { url: string; width: number; height: number; pdf?: boolean };

type Props =
  | { kind: "sample"; html: string; activeKey: string | null }
  | { kind: "image"; pages: Photo[]; boxes: Record<string, Box | undefined>; activeKey: string | null; busy?: boolean };

/** Shows the original letter: a sample (HTML with <mark data-k>) or the user's photos with fact boxes. */
export default function LetterView(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  // Same element on every render, so re-renders (ticking a step, the dock appearing) never rewrite the
  // letter's HTML and wipe the highlight (found in Loop 5).
  const html = props.kind === "sample" ? props.html : "";
  const sampleHtml = useMemo(() => <div lang="ja" dangerouslySetInnerHTML={{ __html: html }} />, [html]);
  const contentKey = props.kind === "sample" ? props.html : props.pages.map((p) => p.url).join("|");

  // Highlight the active fact and scroll it into view.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const marks = Array.from(el.querySelectorAll<HTMLElement>("[data-k]"));
    marks.forEach((m) => m.classList.toggle("on", !!props.activeKey && m.dataset.k === props.activeKey));
    const first = marks.find((m) => m.dataset.k === props.activeKey);
    if (!first) return;
    if (el.scrollHeight > el.clientHeight + 4) {
      el.scrollTo({ top: Math.max(0, first.offsetTop - el.clientHeight / 3), behavior: "smooth" });
    }
    if (window.innerWidth <= 900) first.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [props.activeKey, contentKey]);

  if (props.kind === "sample") {
    return (
      <div className="letter jp" ref={ref} tabIndex={0} role="region" aria-label="Original letter (sample)">
        <span className="sample-tag">Sample letter, made-up city</span>
        {/* Trusted, static HTML from lib/samples.ts — never user content. */}
        {sampleHtml}
      </div>
    );
  }

  const { pages, boxes } = props;
  const pct = (b: Box, p: Photo) => ({
    left: `${(b.x0 / p.width) * 100}%`,
    top: `${(b.y0 / p.height) * 100}%`,
    width: `${((b.x1 - b.x0) / p.width) * 100}%`,
    height: `${((b.y1 - b.y0) / p.height) * 100}%`
  });

  return (
    <div className="letter photo" ref={ref} tabIndex={0} role="region" aria-label={pages.length > 1 ? `Your letter, ${pages.length} pages` : "Your letter"}>
      <div className="pages">
        {pages.map((p, i) => (
          <figure key={p.url}>
            {pages.length > 1 && <figcaption>Page {i + 1} of {pages.length}</figcaption>}
            <div className="photo-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element -- blob: URL from the user's own device */}
              <img src={p.url} alt={pages.length > 1 ? `Your letter, page ${i + 1}` : "Your letter"} width={p.width} height={p.height} />
              {Object.entries(boxes).map(([key, b]) =>
                b && (b.page ?? 0) === i ? <span key={key} data-k={key} className="box" style={pct(b, p)} aria-hidden="true" /> : null
              )}
              {props.busy && <div className="scan" aria-hidden="true" />}
            </div>
          </figure>
        ))}
      </div>
    </div>
  );
}
