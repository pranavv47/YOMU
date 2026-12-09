"use client";

import { useRef, useState, type DragEvent, type ReactNode } from "react";
import type { Photo } from "./LetterView";

type Props = {
  pages: Photo[];
  max: number;
  disabled?: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, to: number) => void;
  onRead: () => void;
  /** Shown above the tray, e.g. "Welcome back" after the phone reloaded the page (Loop 4). */
  notice?: ReactNode;
};

/**
 * Upload screen. Official letters are often several pages plus a payment slip, so the user
 * collects every page first (several photos at once, or one by one with the camera), checks
 * the order, then taps "Read letter". Nothing is sent until then.
 */
export default function UploadBox({ pages, max, disabled, onAdd, onRemove, onMove, onRead, notice }: Props) {
  const pick = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const n = pages.length;
  const full = n >= max;

  const take = (list: FileList | null) => {
    const files = list ? Array.from(list) : [];
    if (files.length && !disabled) onAdd(files);
  };

  const inputs = (
    <>
      <input ref={pick} type="file" accept="image/*,application/pdf,.pdf" multiple hidden onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
    </>
  );
  const dropProps = {
    onDragOver: (e: DragEvent) => { e.preventDefault(); setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }
  };

  if (n === 0) {
    return (
      <div className={`drop${over ? " over" : ""}`} {...dropProps}>
        <p className="drop-title">Add photos or a PDF of your letter</p>
        <p className="muted">Add every page, and the payment slip (納付書) if there is one. You can pick several photos or a PDF at once.</p>
        <ul className="tips">
          <li>Lay it flat</li>
          <li>Good light</li>
          <li>Whole page in the frame</li>
        </ul>
        <p className="warn-line">Cover your My Number and bank account numbers before taking photos. PDFs are read as they are.</p>
        <div className="drop-btns">
          <button type="button" className="btn pri" onClick={() => cam.current?.click()} disabled={disabled}>Take photo</button>
          <button type="button" className="btn" onClick={() => pick.current?.click()} disabled={disabled}>Choose photos or PDF</button>
        </div>
        <p className="muted small">or drop images or PDFs here · up to {max} pages · JPEG, PNG, WebP or PDF</p>
        <p className="muted small">By adding photos, you agree that they are sent to Anthropic’s Claude API (USA) to be read. Yomu’s server doesn’t keep them; Anthropic deletes them within 30 days. <a href="/privacy">Privacy</a></p>
        {inputs}
      </div>
    );
  }

  return (
    <div className={`tray-box${over ? " over" : ""}`} {...dropProps}>
      {notice}
      <div className="tray-head">
        <b>Your letter · {n} page{n === 1 ? "" : "s"}</b>
        <span className="muted small">{full ? `That’s the most (${max} pages).` : "Missing a page or the payment slip? Add it now."}</span>
      </div>
      <ol className="tray" aria-label="Pages in order">
        {pages.map((p, i) => (
          <li key={p.url}>
            {/* eslint-disable-next-line @next/next/no-img-element -- blob: URL from the user's own device */}
            <img className="shot" src={p.url} alt={`Page ${i + 1}`} />
            <span className="num">Page {i + 1}{p.pdf ? " · PDF" : ""}</span>
            <div className="bar">
              <button type="button" className="ic" onClick={() => onMove(i, i - 1)} disabled={disabled || i === 0} aria-label={`Move page ${i + 1} earlier`}>←</button>
              <button type="button" className="ic" onClick={() => onMove(i, i + 1)} disabled={disabled || i === n - 1} aria-label={`Move page ${i + 1} later`}>→</button>
              <button type="button" className="ic" onClick={() => onRemove(i)} disabled={disabled} aria-label={`Remove page ${i + 1}`}>×</button>
            </div>
          </li>
        ))}
        {!full && (
          <li className="add">
            <b>Add page {n + 1}</b>
            <button type="button" className="btn" onClick={() => cam.current?.click()} disabled={disabled}>Take photo</button>
            <button type="button" className="btn" onClick={() => pick.current?.click()} disabled={disabled}>Photos or PDF</button>
          </li>
        )}
      </ol>
      <div className="read-row">
        <button type="button" className="btn pri" onClick={onRead} disabled={disabled}>Read letter ({n} page{n === 1 ? "" : "s"})</button>
        <span className="muted small">Pages are read together, in this order.</span>
      </div>
      <p className="muted small">By reading, you agree that these photos are sent to Anthropic’s Claude API (USA). Yomu’s server doesn’t keep them; Anthropic deletes them within 30 days. <a href="/privacy">Privacy</a></p>
      {inputs}
    </div>
  );
}
