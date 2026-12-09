"use client";

import { useEffect, useMemo, useState } from "react";
import type { SavedLetter } from "@/lib/storage";
import { daysLeft, niceDate } from "@/lib/dates";

type Props = {
  letters: SavedLetter[];
  activeId: string | null;
  keepPhotos: boolean | null;
  onOpen: (l: SavedLetter) => void;
  onDelete: (id: string) => void;
  onDeleteAll: () => void;
  onKeepPhotos: (v: boolean) => void;
};

/** Gallery of letters kept on this device (IndexedDB). Photos never leave the browser from here. */
export default function MyLetters({ letters, activeId, keepPhotos, onOpen, onDelete, onDeleteAll, onKeepPhotos }: Props) {
  const [confirmAll, setConfirmAll] = useState(false);

  // One object URL per stored photo; revoked when the list changes or the component unmounts.
  const urls = useMemo(() => Object.fromEntries(letters.map((l) => [l.id, URL.createObjectURL(l.images[0])])), [letters]);
  useEffect(() => () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u)), [urls]);

  return (
    <section className="mine" aria-labelledby="mine-h">
      <div className="mine-head">
        <h3 id="mine-h">My letters <span className="muted light">· kept only on this device</span></h3>
        <label className="toggle">
          <input type="checkbox" checked={keepPhotos === true} onChange={(e) => onKeepPhotos(e.target.checked)} />
          <span>Keep new letters on this device</span>
        </label>
      </div>

      {letters.length === 0 ? (
        <p className="muted small">{keepPhotos ? "Letters you read appear here so you can look at them again." : "Photos are not being kept. Turn this on to look back at letters later."}</p>
      ) : (
        <>
          <ul className="gallery">
            {letters.map((l) => {
              const d = l.result.deadline ? daysLeft(l.result.deadline) : null;
              return (
                <li key={l.id} className={activeId === l.id ? "on" : ""}>
                  <button type="button" className="thumb" onClick={() => onOpen(l)} aria-label={`Open ${l.result.type}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urls[l.id]} alt="" />
                  </button>
                  <div className="meta">
                    <b>{l.result.type}</b>
                    {l.images.length > 1 && <span className="muted small">{l.images.length} pages</span>}
                    <span className="muted small">
                      {l.result.deadline ? `${niceDate(l.result.deadline)}${d !== null && d >= 0 && l.result.action ? ` · ${d}d left` : ""}` : `Read ${new Date(l.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
                    </span>
                    <button type="button" className="link danger" onClick={() => onDelete(l.id)}>Delete</button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="row">
            {confirmAll ? (
              <>
                <span className="small">Delete all {letters.length} letters from this device?</span>
                <button type="button" className="btn sm danger" onClick={() => { onDeleteAll(); setConfirmAll(false); }}>Delete all</button>
                <button type="button" className="btn sm" onClick={() => setConfirmAll(false)}>Cancel</button>
              </>
            ) : (
              <button type="button" className="link danger" onClick={() => setConfirmAll(true)}>Delete all letters</button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
