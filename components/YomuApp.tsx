"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AnswerCard from "./AnswerCard";
import Deadlines from "./Deadlines";
import LetterView, { type Photo } from "./LetterView";
import MyLetters from "./MyLetters";
import UploadBox from "./UploadBox";
import { DEADLINES_EVENT } from "./HeaderDeadlines";
import { SAMPLES } from "@/lib/samples";
import { prepareImage } from "@/lib/image";
import { isPdf, pdfToPages, PdfPasswordError } from "@/lib/pdf";
import type { CalItem } from "@/lib/calendar";
import type { Box, LetterResult, Progress, ReadLetterResponse } from "@/lib/types";
import {
  clearTray, deleteAllLetters, deleteLetter, deviceId, forgetProgress, listLetters, loadDeadlines, loadKeepPhotos, loadProgress, loadTray, newId,
  saveLetter, saveTray, storeDeadlines, storeKeepPhotos, storeProgress, type Deadline, type SavedLetter, type TrayPage
} from "@/lib/storage";

/** The photos of the letter being read: blobs to send (and retry), object URLs to show. */
type Photos = { blobs: Blob[]; pages: Photo[] };
type View =
  | { kind: "sample"; id: string }
  | { kind: "upload" }
  | { kind: "reading" }
  | { kind: "result"; result: LetterResult; letterId: string | null; key: string }
  | { kind: "split"; result: LetterResult } // photos hold 2+ different letters: read one at a time
  | { kind: "error"; title: string; message: string; retry: boolean };

/** A letter still to read after a split: its name, 1-based page numbers and photos. */
type QueuedLetter = { type: string; nums: number[]; photos: Photos };

/** Screens for the browser's back button. "reading" and "error" belong to the photo screen. */
type Screen = "samples" | "add" | "answer";
const screenOf = (v: View): Screen => (v.kind === "sample" ? "samples" : v.kind === "result" || v.kind === "split" ? "answer" : "add");

const TIMEOUT_MS = 90_000;
const MID_MS = 10_000;  // reading message changes to "Finding the deadline…"
const SLOW_MS = 30_000; // then to "Still reading… weak signal?"
const MAX_PAGES = 8;
const NO_PHOTOS: Photos = { blobs: [], pages: [] };

function inAppBrowser(): string {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/\bLine\//i.test(ua)) return "LINE";
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/FBAN|FBAV/i.test(ua)) return "Facebook";
  return "";
}

/**
 * The reader's place when the user opens another page (Why Yomu, Privacy…) and comes back.
 * Kept in memory only, never in storage: it lasts until the page is reloaded or closed.
 */
type Memo = { view: View; photos: Photos; queue: QueuedLetter[]; last: { view: Extract<View, { kind: "result" }>; photos: Photos } | null; replaceId: string | null };
let memo: Memo | null = null;

/** Take the remembered place, matched to the history entry being shown (Back may land on any of the three screens). */
function resume(): Memo | null {
  const m = memo;
  memo = null;
  if (!m || typeof window === "undefined") return null;
  const want: Screen | undefined = window.history.state?.yomu;
  let view: View = m.view.kind === "reading" || m.view.kind === "error" ? { kind: "upload" } : m.view; // a reading was stopped when the user left
  let photos = m.photos;
  if (want === "answer" && m.last) { view = m.last.view; photos = m.last.photos; }
  else if (want === "add") view = { kind: "upload" };
  else if (want === "samples" && view.kind !== "sample") view = { kind: "sample", id: SAMPLES[0].id };
  return { ...m, view, photos };
}

export default function YomuApp() {
  const [boot] = useState(resume);
  const [view, setViewState] = useState<View>(boot?.view ?? { kind: "sample", id: SAMPLES[0].id });
  const [photos, setPhotos] = useState<Photos>(boot?.photos ?? NO_PHOTOS);
  const [active, setActive] = useState<string | null>(null);
  // Loop 5: after "Show" on a phone the letter is far below the answer; while the answer is out of view
  // the dock offers "Back to answer". peek = the user has not used it yet for the active fact.
  const [peek, setPeek] = useState(false);
  const [answerInView, setAnswerInView] = useState(true);
  const answerRef = useRef<HTMLDivElement>(null);
  const [letters, setLetters] = useState<SavedLetter[]>([]);
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [keepPhotos, setKeepPhotos] = useState<boolean | null>(null);
  const [toast, setToast] = useState("");
  const [progress, setProgress] = useState<Progress>({ done: [], own: null });
  const [stage, setStage] = useState(0); // reading progress message: 0 start, 1 after 10 s, 2 after 30 s
  const [inApp, setInApp] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [queue, setQueueState] = useState<QueuedLetter[]>(boot?.queue ?? []);
  const [welcome, setWelcome] = useState(0); // Loop 4: pages brought back after the phone reloaded the page
  const draftReady = useRef(false);          // don't save (or delete) the tray draft before it has been restored

  const viewRef = useRef(view);
  const photosRef = useRef(photos);
  const lastResult = useRef<{ view: Extract<View, { kind: "result" }>; photos: Photos } | null>(boot?.last ?? null);
  const abort = useRef<AbortController | null>(null);
  const pendingRetry = useRef(false);
  const hiddenDuringRead = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const busy = view.kind === "reading";
  const keepRef = useRef(keepPhotos);
  keepRef.current = keepPhotos;
  const replaceIdRef = useRef<string | null>(boot?.replaceId ?? null); // saved letter to update when a page is added
  const homePath = useRef("");

  /** Change view; push a history entry when the screen changes so Back returns to the previous screen. */
  const setView = useCallback((next: View, opts: { fromHistory?: boolean } = {}) => {
    const prev = viewRef.current;
    viewRef.current = next;
    setViewState(next);
    if (!opts.fromHistory && screenOf(prev) !== screenOf(next)) {
      window.history.pushState({ ...window.history.state, yomu: screenOf(next) }, "");
    }
  }, []);

  /** Swap the photos, freeing object URLs that are no longer shown or kept for back/forward. */
  const queueRef = useRef<QueuedLetter[]>(boot?.queue ?? []);
  const applyPhotos = useCallback((next: Photos) => {
    const keep = new Set([...next.pages, ...(lastResult.current?.photos.pages ?? []), ...queueRef.current.flatMap((q) => q.photos.pages)].map((p) => p.url));
    photosRef.current.pages.forEach((p) => { if (!keep.has(p.url)) URL.revokeObjectURL(p.url); });
    photosRef.current = next;
    setPhotos(next);
  }, []);

  const say = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);

  const trayOf = (ph: Photos): TrayPage[] => ph.blobs.map((blob, i) => ({ blob, width: ph.pages[i].width, height: ph.pages[i].height, pdf: !!ph.pages[i].pdf }));
  const fromTray = (t: TrayPage[]): Photos => ({ blobs: t.map((p) => p.blob), pages: t.map((p) => ({ url: URL.createObjectURL(p.blob), width: p.width, height: p.height, pdf: p.pdf })) });

  // Load on-device data after mount (never during server render).
  useEffect(() => {
    setDeadlines(loadDeadlines());
    setKeepPhotos(loadKeepPhotos());
    listLetters().then(setLetters);
    setInApp(inAppBrowser());
    // Loop 4: if the phone reloaded the page while the user was adding pages, bring the pages back.
    // Only on the photo screen, so someone else opening Yomu on a shared phone doesn't see them.
    const was: Screen | undefined = window.history.state?.yomu;
    homePath.current = window.location.pathname;
    // Keep the router's own history data; record which reader screen this entry shows.
    window.history.replaceState({ ...window.history.state, yomu: screenOf(viewRef.current) }, "");
    let live = true;
    (!boot && (was === "add" || was === "answer") ? loadTray(MAX_PAGES) : Promise.resolve(null)).then((saved) => {
      if (!live) return;
      if (saved && !photosRef.current.blobs.length && viewRef.current.kind === "sample") {
        applyPhotos(fromTray(saved));
        setWelcome(saved.length);
        viewRef.current = { kind: "upload" };
        setViewState({ kind: "upload" });
        window.history.replaceState({ ...window.history.state, yomu: "add" }, "");
      }
      draftReady.current = true;
    });
    return () => {
      live = false;
      abort.current?.abort();
      // Leaving for another page: remember where the reader was (memory only).
      memo = { view: viewRef.current, photos: photosRef.current, queue: queueRef.current, last: lastResult.current, replaceId: replaceIdRef.current };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyPhotos]);

  // Keep the tray as a draft while the user is collecting pages.
  useEffect(() => {
    if (!draftReady.current || view.kind !== "upload") return;
    const t = setTimeout(() => {
      saveTray(trayOf(photos));
    }, 150);
    return () => clearTimeout(t);
  }, [photos, view.kind]);

  // Back / forward between the three screens.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (window.location.pathname !== homePath.current) return; // Back to another page: the router handles it
      if (viewRef.current.kind === "reading") return; // keep reading; the answer appears when ready
      const target: Screen = e.state?.yomu ?? "samples";
      setActive(null);
      if (target === "answer" && lastResult.current) {
        applyPhotos(lastResult.current.photos);
        setView(lastResult.current.view, { fromHistory: true });
      } else if (target === "add") {
        setView({ kind: "upload" }, { fromHistory: true }); // pages stay in the tray
      } else {
        setView({ kind: "sample", id: SAMPLES[0].id }, { fromHistory: true });
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [setView, applyPhotos]);

  // Warn before leaving the page while a letter is being read.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  /** Show an answer and, if the user agreed to keep letters, save it on this phone. */
  const commitResult = useCallback(async (result: LetterResult, current: Photos, replaceId: string | null) => {
    let letterId: string | null = null;
    if (keepRef.current === true && result.isLetter) {
      const l: SavedLetter = { id: replaceId ?? newId(), createdAt: Date.now(), images: current.blobs, result };
      if (await saveLetter(l)) {
        letterId = l.id;
        setLetters(await listLetters());
      }
    }
    const next: Extract<View, { kind: "result" }> = { kind: "result", result, letterId, key: letterId ? `letter:${letterId}` : `upload:${Date.now()}` };
    lastResult.current = { view: next, photos: current };
    setView(next);
  }, [setView]);

  /** Send the current photos. Used for the first reading, Try again, auto-retry and added pages. */
  const send = useCallback(async (replaceId: string | null = null) => {
    const current = photosRef.current;
    if (!current.blobs.length) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      pendingRetry.current = true;
      setView({ kind: "error", title: "You’re offline.", message: "Your photo is kept on this phone. Yomu will try again as soon as you have signal, or tap Try again.", retry: true });
      return;
    }
    pendingRetry.current = false;
    hiddenDuringRead.current = document.hidden;
    setStage(0);
    setView({ kind: "reading" });

    const ctrl = new AbortController();
    abort.current = ctrl;
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    const midTimer = setTimeout(() => setStage(1), MID_MS);
    const slowTimer = setTimeout(() => setStage(2), SLOW_MS);
    try {
      const form = new FormData();
      current.blobs.forEach((b, i) => {
        form.append("image", b, `page-${i + 1}.jpg`);
        form.append("width", String(current.pages[i].width));
        form.append("height", String(current.pages[i].height));
      });
      const res = await fetch("/api/read-letter", { method: "POST", body: form, signal: ctrl.signal, headers: { "x-yomu-device": deviceId() } });
      const data = (await res.json().catch(() => null)) as ReadLetterResponse | null;
      if (!data) throw new Error("bad_response");
      if (!data.ok) {
        setView({ kind: "error", title: data.error, message: "Your photo is kept on this phone.", retry: data.code !== "not_configured" && data.code !== "bad_request" });
        return;
      }

      setActive(null);
      clearTray(); // read: the draft is no longer needed
      if (data.result.split && data.result.split.length >= 2) {
        // Loop 2: several letters in one reading. Never merge them; nothing is saved until one letter is read.
        setView({ kind: "split", result: data.result });
        return;
      }
      await commitResult(data.result, current, replaceId);
    } catch (e) {
      const timedOut = e instanceof DOMException && e.name === "AbortError" && !document.hidden;
      const interrupted = document.hidden || hiddenDuringRead.current || navigator.onLine === false;
      if (interrupted) pendingRetry.current = true;
      setView(
        interrupted
          ? { kind: "error", title: "Reading was interrupted.", message: "This happens when the signal drops or you switch apps. Your photo is kept, and Yomu tries again automatically when you are back.", retry: true }
          : timedOut
            ? { kind: "error", title: "Reading took too long.", message: "The signal may be weak. Your photo is kept on this phone; tap Try again.", retry: true }
            : { kind: "error", title: "Couldn’t reach Yomu.", message: "Check your signal and tap Try again. Your photo is kept on this phone.", retry: true }
      );
    } finally {
      clearTimeout(timer);
      clearTimeout(midTimer);
      clearTimeout(slowTimer);
      abort.current = null;
    }
  }, [setView, commitResult]);

  // Auto-retry when the signal comes back or the user returns to the app.
  useEffect(() => {
    const retry = () => {
      if (pendingRetry.current && !document.hidden && viewRef.current.kind === "error") send(replaceIdRef.current);
    };
    const onVis = () => {
      if (document.hidden && viewRef.current.kind === "reading") hiddenDuringRead.current = true;
      retry();
    };
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [send]);

  /** Add photos and/or PDFs to the page tray. Nothing is sent until "Read letter". */
  async function addPhotos(files: File[]) {
    if (busy || preparing) return;
    const usable = files.filter((f) => f.type.startsWith("image/") || isPdf(f));
    const notes: string[] = [];
    setWelcome(0);
    if (usable.length < files.length) notes.push("Only photos, screenshots and PDFs can be added.");
    setPreparing(true);
    let failed = 0;
    const append = (blob: Blob, width: number, height: number, pdf: boolean) => {
      const cur = photosRef.current;
      applyPhotos({ blobs: [...cur.blobs, blob], pages: [...cur.pages, { url: URL.createObjectURL(blob), width, height, pdf }] });
    };
    try {
      for (const f of usable) {
        const room = MAX_PAGES - photosRef.current.blobs.length;
        if (room <= 0) { notes.push(`Up to ${MAX_PAGES} pages per letter.`); break; }
        try {
          if (isPdf(f)) {
            const { pages, total } = await pdfToPages(f, room);
            pages.forEach((p) => append(p.blob, p.width, p.height, true));
            if (total > pages.length) notes.push(`Added the first ${pages.length} of ${total} PDF pages (up to ${MAX_PAGES} per letter).`);
          } else {
            const p = await prepareImage(f);
            append(p.blob, p.width, p.height, false);
          }
        } catch (e) {
          if (e instanceof PdfPasswordError) notes.push("That PDF is password-protected. Open it, take a screenshot of each page, and add those.");
          else failed++;
        }
      }
    } finally {
      setPreparing(false);
    }
    if (failed) notes.push(`${failed} file${failed === 1 ? "" : "s"} couldn’t be opened. Try a JPEG, PNG or PDF.`);
    if (notes.length) say(notes.join(" "));
  }

  function removePage(i: number) {
    setWelcome(0);
    const cur = photosRef.current;
    applyPhotos({ blobs: cur.blobs.filter((_, j) => j !== i), pages: cur.pages.filter((_, j) => j !== i) });
  }

  function movePage(i: number, to: number) {
    const cur = photosRef.current;
    if (to < 0 || to >= cur.blobs.length) return;
    setWelcome(0);
    const blobs = [...cur.blobs], pages = [...cur.pages];
    [blobs[i], blobs[to]] = [blobs[to], blobs[i]];
    [pages[i], pages[to]] = [pages[to], pages[i]];
    applyPhotos({ blobs, pages });
  }

  function readPages() {
    if (busy || preparing || !photosRef.current.blobs.length) return;
    setActive(null);
    send(replaceIdRef.current);
  }

  const setQueue = (q: QueuedLetter[]) => { queueRef.current = q; setQueueState(q); };
  const subset = (cur: Photos, idx: number[]): Photos => ({ blobs: idx.map((i) => cur.blobs[i]), pages: idx.map((i) => cur.pages[i]) });

  /** Split: read one of the letters now; queue the others ("Read it next"). */
  function readGroup(i: number) {
    if (view.kind !== "split" || !view.result.split) return;
    const cur = photosRef.current;
    const groups = view.result.split;
    setQueue(groups.filter((_, j) => j !== i).map((g) => ({ type: g.type, nums: g.pages.map((n) => n + 1), photos: subset(cur, g.pages) })));
    replaceIdRef.current = null;
    applyPhotos(subset(cur, groups[i].pages));
    send(null);
  }

  /** Split: the user says the photos are one letter after all. Show the combined answer with a warning. */
  function readTogether() {
    if (view.kind !== "split") return;
    setQueue([]);
    commitResult({ ...view.result, split: undefined, mixedWarning: true }, photosRef.current, null);
  }

  function readNext() {
    const [next, ...rest] = queueRef.current;
    if (!next || busy) return;
    setQueue(rest);
    replaceIdRef.current = null;
    applyPhotos(next.photos);
    send(null);
  }

  /** keepPages: reopen the tray with this letter's pages, to add a missing page or the payment slip. */
  /** restore: the main "Read your letter" button brings back a tray draft; Retake and Read another letter start empty. */
  function startUpload(keepPages = false, restore = false) {
    if (busy) return;
    setActive(null);
    setWelcome(0);
    if (keepPages) {
      replaceIdRef.current = lastResult.current?.view.letterId ?? null;
    } else {
      const tryRestore = restore && viewRef.current.kind !== "upload" && draftReady.current;
      replaceIdRef.current = null;
      setQueue([]);
      applyPhotos(NO_PHOTOS);
      if (tryRestore) {
        // The screen opens at once; pages left from before (the phone reloaded the page, or the user
        // looked at a sample) slot in a moment later. No saving meanwhile, so the draft isn't overwritten.
        draftReady.current = false;
        loadTray(MAX_PAGES).then((saved) => {
          if (saved && viewRef.current.kind === "upload" && !photosRef.current.blobs.length) {
            applyPhotos(fromTray(saved));
            setWelcome(saved.length);
          } else if (viewRef.current.kind === "upload" && photosRef.current.blobs.length) {
            saveTray(trayOf(photosRef.current)); // pages added in the meantime
          }
          draftReady.current = true;
        });
      }
    }
    setView({ kind: "upload" });
  }

  /** Welcome-back notice: remove the restored pages and start a new letter. */
  function startOver() {
    setWelcome(0);
    applyPhotos(NO_PHOTOS);
    clearTray();
    say("Pages removed from this phone");
  }

  function openSample(id: string) {
    if (busy) return;
    setActive(null);
    setView({ kind: "sample", id });
  }

  function openSaved(l: SavedLetter) {
    if (busy) return;
    setActive(null);
    const sizes = l.result.pages ?? (l.result.image ? [l.result.image] : []);
    const next: Photos = {
      blobs: l.images,
      pages: l.images.map((b, i) => ({ url: URL.createObjectURL(b), width: sizes[i]?.width ?? 1, height: sizes[i]?.height ?? 1 }))
    };
    applyPhotos(next);
    const v: Extract<View, { kind: "result" }> = { kind: "result", result: l.result, letterId: l.id, key: `letter:${l.id}` };
    lastResult.current = { view: v, photos: next };
    setView(v);
    document.getElementById("read")?.scrollIntoView({ behavior: "smooth" });
  }

  /** First answer ever: ask whether to keep letters on this phone (nothing is kept until "yes"). */
  async function answerKeep(yes: boolean) {
    setKeepPhotos(yes);
    storeKeepPhotos(yes);
    if (!yes) { say("Letters won’t be kept on this phone"); return; }
    if (view.kind !== "result") return;
    const l: SavedLetter = { id: newId(), createdAt: Date.now(), images: photosRef.current.blobs, result: view.result };
    if (await saveLetter(l)) {
      storeProgress(`letter:${l.id}`, progress); // keep ticks made so far
      const v: Extract<View, { kind: "result" }> = { ...view, letterId: l.id, key: `letter:${l.id}` };
      lastResult.current = { view: v, photos: photosRef.current };
      setView(v, { fromHistory: true });
      setLetters(await listLetters());
      say("Kept on this phone. Delete it any time in My letters.");
    }
  }

  async function removeLetter(id: string) {
    await deleteLetter(id);
    forgetProgress(`letter:${id}`);
    setLetters(await listLetters());
    if (view.kind === "result" && view.letterId === id) startUpload(false);
    say("Deleted from this device");
  }

  async function removeAll() {
    letters.forEach((l) => forgetProgress(`letter:${l.id}`));
    await deleteAllLetters();
    setLetters([]);
    if (view.kind === "result" && view.letterId) startUpload(false);
    say("All letters deleted from this device");
  }

  // Ticked steps and the reader's own deadline, per letter, kept in this browser.
  const progressKey = view.kind === "sample" ? `sample:${view.id}` : view.kind === "result" ? view.key : null;
  useEffect(() => {
    setProgress(progressKey ? loadProgress(progressKey) : { done: [], own: null });
  }, [progressKey]);

  function updateProgress(next: Progress) {
    setProgress(next);
    if (progressKey) storeProgress(progressKey, next);
  }

  function toggleStep(i: number, done: boolean, total: number) {
    const d = [...progress.done];
    d[i] = done;
    updateProgress({ ...progress, done: d });
    if (done && d.filter(Boolean).length >= total) say("All steps done. Nice work.");
  }

  function setYear(year: number) {
    updateProgress({ ...progress, year });
  }

  function setOwnDeadline(date: string | null) {
    updateProgress({ ...progress, own: date });
    if (date) say("Your deadline is set");
  }

  function saveDeadline(item: CalItem) {
    const next = deadlines.filter((d) => !(d.type === item.type && d.date === item.date));
    next.push({ id: newId(), ...item });
    setDeadlines(next);
    storeDeadlines(next);
    window.dispatchEvent(new Event(DEADLINES_EVENT));
    say("Deadline saved on this device");
  }

  function doneDeadline(id: string) {
    const next = deadlines.filter((d) => d.id !== id);
    setDeadlines(next);
    storeDeadlines(next);
    window.dispatchEvent(new Event(DEADLINES_EVENT));
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); say("Summary copied"); } catch { say("Copy isn’t available in this browser"); }
  }

  function changeKeep(v: boolean) {
    setKeepPhotos(v);
    storeKeepPhotos(v);
    say(v ? "New letters will be kept on this device" : "New letters won’t be kept");
  }

  const n = photos.blobs.length;
  const readingMessage =
    stage === 2 ? "Still reading… On a weak signal this can take longer. Your photo is safe on this phone."
    : stage === 1 ? "Finding the deadline, amount and steps…"
    : `Reading ${n > 1 ? `${n} pages` : "your letter"}… this usually takes 10–30 seconds. Please stay on this page.`;
  const backFact = active && peek && !answerInView && (view.kind === "sample" || view.kind === "result")
    ? (view.kind === "sample" ? SAMPLES.find((s) => s.id === view.id)?.result : view.result)?.facts.find((f) => f.key === active) ?? null
    : null;
  const dock: "read" | "busy" | "back" | null = view.kind === "reading" ? "busy" : view.kind === "upload" && n > 0 ? "read" : backFact ? "back" : null;
  useEffect(() => {
    const el = answerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => setAnswerInView(es[0].isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  function backToAnswer() {
    const key = active;
    setPeek(false);
    const f = key ? document.querySelector<HTMLElement>(`.facts [data-fact="${key}"]`) : null;
    if (f) { f.scrollIntoView({ behavior: "smooth", block: "center" }); f.focus({ preventScroll: true }); }
    else answerRef.current?.scrollIntoView({ behavior: "smooth" });
  }
  useEffect(() => {
    document.body.classList.toggle("docked", !!dock);
    return () => document.body.classList.remove("docked");
  }, [dock]);

  const sample = view.kind === "sample" ? SAMPLES.find((s) => s.id === view.id) ?? SAMPLES[0] : null;
  const result = sample ? sample.result : view.kind === "result" ? view.result : null;
  const showPhotos = (view.kind === "reading" || view.kind === "result" || view.kind === "split" || view.kind === "error") && photos.pages.length > 0;
  const boxes: Record<string, Box | undefined> = Object.fromEntries((result?.facts ?? []).map((f) => [f.key, f.box]));
  const userTab = view.kind !== "sample";
  const keepPrompt =
    view.kind === "result" && view.result.isLetter && !view.letterId && keepPhotos === null ? (
      <div className="keep">
        <b>Keep this letter on this phone?</b> You can look at it again later. Anyone who uses this phone could see it.
        <div className="notice-row">
          <button type="button" className="btn" onClick={() => answerKeep(true)}>Keep it</button>
          <button type="button" className="btn" onClick={() => answerKeep(false)}>Don’t keep</button>
        </div>
      </div>
    ) : null;

  return (
    <>
      {inApp && (
        <p className="inapp" role="note">
          You’re in {inApp}’s browser. To keep your deadlines and add them to your calendar, open Yomu in Safari or Chrome: tap the ⋯ menu, then “Open in browser”.
        </p>
      )}

      <div className="picker">
        <button type="button" className="btn pri upload" aria-pressed={userTab} onClick={() => startUpload(false, true)}>
          Read your letter
        </button>
        <div className="samples" role="group" aria-label="Sample letters">
          <span className="lbl">or try a sample:</span>
          <div className="chips">
            {SAMPLES.map((s) => (
              <button key={s.id} type="button" className="chip" aria-pressed={view.kind === "sample" && view.id === s.id} onClick={() => openSample(s.id)} disabled={busy}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={`reader${view.kind === "upload" ? " uploading" : ""}`}>
        <div className="pane">
          {sample ? (
            <LetterView kind="sample" html={sample.html} activeKey={active} />
          ) : showPhotos ? (
            <LetterView kind="image" pages={photos.pages} boxes={boxes} activeKey={active} busy={busy} />
          ) : (
            <UploadBox
              pages={photos.pages} max={MAX_PAGES} disabled={busy || preparing} onAdd={addPhotos} onRemove={removePage} onMove={movePage} onRead={readPages}
              notice={welcome > 0 && photos.pages.length > 0 ? (
                <div className="notice back" role="status">
                  <b>Welcome back: your {welcome} page{welcome === 1 ? " is" : "s are"} still here.</b> Add the rest, or start again with a different letter.
                  <div className="notice-row"><button type="button" className="btn" onClick={startOver}>Start over</button></div>
                </div>
              ) : null}
            />
          )}
          {showPhotos && !busy && <button type="button" className="link again" onClick={() => startUpload(false)}>Read another letter</button>}
        </div>

        <div className={`answer${result ? " first" : ""}`} ref={answerRef}>
          {result ? (
            <AnswerCard
              result={result}
              progress={progress}
              activeKey={active}
              onFact={(k) => { setActive((a) => (a === k ? null : k)); setPeek(true); }}
              onToggleStep={(i, d) => toggleStep(i, d, result.steps.length)}
              onSetOwnDeadline={setOwnDeadline}
              onSetYear={setYear}
              onSaveDeadline={saveDeadline}
              onCopy={copy}
              onRetake={() => startUpload(false)}
              onAddPage={() => startUpload(true)}
              canAddPage
              keepPrompt={keepPrompt}
              topNotice={
                view.kind === "result" && queue.length > 0 ? (
                  <div className="notice">
                    <b>You also added another letter:</b> {queue[0].type} ({queue[0].nums.length === 1 ? `page ${queue[0].nums[0]}` : `pages ${queue[0].nums.join(", ")}`}).
                    <div className="notice-row"><button type="button" className="btn" onClick={readNext}>Read it next</button></div>
                  </div>
                ) : null
              }
            />
          ) : view.kind === "split" && view.result.split ? (
            <div className="card">
              <div className="top">
                <div className="kind"><span>{photos.blobs.length} pages</span></div>
                <h2 className="verdict">These look like {view.result.split.length} different letters.</h2>
                <p className="plain">Reading them together could mix up their deadlines and amounts. Read one letter at a time.</p>
              </div>
              <ol className="split">
                {view.result.split.map((g, i) => (
                  <li key={i}>
                    <div><b>{g.type}</b><span className="muted">{g.pages.length === 1 ? `page ${g.pages[0] + 1}` : `pages ${g.pages.map((n) => n + 1).join(", ")}`}</span></div>
                    <button type="button" className={`btn${i === 0 ? " pri" : ""}`} onClick={() => readGroup(i)}>Read this letter</button>
                  </li>
                ))}
              </ol>
              <div className="err-acts"><button type="button" className="link" onClick={readTogether}>They’re one letter: read them together</button></div>
            </div>
          ) : view.kind === "reading" ? (
            <div className="card">
              <div className="busy" role="status">
                <span className="spin" />
                {readingMessage}
              </div>
            </div>
          ) : view.kind === "error" ? (
            <div className="card">
              <div className="top"><h2 className="verdict">{view.title}</h2><p className="plain">{view.message}</p></div>
              <div className="err-acts">
                {view.retry && photos.blobs.length > 0 && <button type="button" className="btn pri" onClick={() => send(replaceIdRef.current)}>Try again</button>}
                <button type="button" className="btn" onClick={() => startUpload(false)}>Take a new photo</button>
              </div>
            </div>
          ) : (
            <div className="card"><div className="top"><h2 className="verdict">Your answer appears here.</h2>
              <p className="plain">Yomu tells you what the letter is and the steps to take, plus the deadline and amount when the letter has them. Each fact shows the Japanese words it came from.</p></div></div>
          )}
        </div>
      </div>

      <Deadlines items={deadlines} onDone={doneDeadline} />
      <MyLetters
        letters={letters}
        activeId={view.kind === "result" ? view.letterId : null}
        keepPhotos={keepPhotos}
        onOpen={openSaved}
        onDelete={removeLetter}
        onDeleteAll={removeAll}
        onKeepPhotos={changeKeep}
      />

      {/* Loop 1 polish: dock fixed to the bottom of phone screens (hidden on wide screens by CSS). */}
      {dock && (
        <div className="dock" role="region" aria-label="Next step">
          {dock === "back" && backFact ? (
            <>
              <button type="button" className="btn pri" onClick={backToAnswer}>↑ Back to answer</button>
              <span className="why">Showing on the letter: {backFact.label}</span>
            </>
          ) : dock === "read" ? (
            <>
              <button type="button" className="btn pri" onClick={readPages} disabled={preparing}>Read letter ({n} page{n === 1 ? "" : "s"})</button>
              <span className="why">Pages are read together, in the order shown.</span>
            </>
          ) : (
            <>
              <div className="st"><span className="spin" aria-hidden="true" />{stage === 2 ? "Still reading… weak signal?" : stage === 1 ? "Finding the deadline, amount and steps…" : `Reading ${n > 1 ? `${n} pages` : "your letter"}… usually 10–30 s`}</div>
              <div className="prog" aria-hidden="true"><i /></div>
            </>
          )}
        </div>
      )}

      <div className={`toast${toast ? " on" : ""}`} role="status" aria-live="polite">{toast}</div>
    </>
  );
}
