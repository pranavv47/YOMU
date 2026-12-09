/**
 * On-device storage. Nothing here ever leaves the browser.
 * - Letters (photo + reading) live in IndexedDB, so the user can look back at them.
 * - Deadlines (type, date, amount only) live in localStorage.
 * Every call fails soft: private browsing or full storage must never break reading a letter.
 */
import type { LetterResult, Progress } from "./types";

/** images = the letter's pages in order. Letters saved before multi-page support have `image` instead. */
export type SavedLetter = { id: string; createdAt: number; images: Blob[]; result: LetterResult };
type StoredLetter = SavedLetter & { image?: Blob };
export type Deadline = { id: string; type: string; date: string; amount: number; action: boolean; own?: boolean };

const DB = "yomu";
const STORE = "letters";
const TRAY = "tray"; // v2 (Loop 4): pages being collected, kept if the phone reloads the page

function openDb(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    if (typeof indexedDB === "undefined") return fail(new Error("no_indexeddb"));
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: "id" });
      if (!req.result.objectStoreNames.contains(TRAY)) req.result.createObjectStore(TRAY);
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>, store: string = STORE): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((ok, fail) => {
      const t = db.transaction(store, mode);
      const r = run(t.objectStore(store));
      t.oncomplete = () => ok(r.result);
      t.onerror = () => fail(t.error);
      t.onabort = () => fail(t.error);
    });
  } finally {
    db.close();
  }
}

export async function listLetters(): Promise<SavedLetter[]> {
  try {
    const all = await tx<StoredLetter[]>("readonly", (s) => s.getAll() as IDBRequest<StoredLetter[]>);
    return all
      .map((l) => ({ ...l, images: Array.isArray(l.images) && l.images.length ? l.images : l.image ? [l.image] : [] }))
      .filter((l) => l.images.length > 0)
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function saveLetter(l: SavedLetter): Promise<boolean> {
  try { await tx("readwrite", (s) => s.put(l)); return true; } catch { return false; }
}

export async function deleteLetter(id: string): Promise<void> {
  try { await tx("readwrite", (s) => s.delete(id)); } catch { /* ignore */ }
}

export async function deleteAllLetters(): Promise<void> {
  try { await tx("readwrite", (s) => s.clear()); } catch { /* ignore */ }
}

/* ---------- page tray draft (Loop 4) ----------
 * Phones often drop the page from memory while the user is in the camera, Files or Mail app,
 * and it reloads empty. The tray is kept here for 24 hours, then ignored and deleted.
 * It is deleted after a reading and on "Start over". Never uploaded. */
export type TrayPage = { blob: Blob; width: number; height: number; pdf: boolean };
type TrayDraft = { pages: TrayPage[]; savedAt: number };
const TRAY_TTL = 24 * 3600 * 1000;

export async function saveTray(pages: TrayPage[]): Promise<void> {
  try {
    if (pages.length) await tx("readwrite", (s) => s.put({ pages, savedAt: Date.now() } satisfies TrayDraft, "current"), TRAY);
    else await tx("readwrite", (s) => s.delete("current"), TRAY);
  } catch { /* ignore */ }
}

export async function clearTray(): Promise<void> {
  try { await tx("readwrite", (s) => s.delete("current"), TRAY); } catch { /* ignore */ }
}

export async function loadTray(maxPages: number): Promise<TrayPage[] | null> {
  try {
    const d = await tx<TrayDraft | undefined>("readonly", (s) => s.get("current") as IDBRequest<TrayDraft | undefined>, TRAY);
    if (!d) return null;
    if (!Array.isArray(d.pages) || !d.pages.length || Date.now() - d.savedAt > TRAY_TTL) { await clearTray(); return null; }
    const pages = d.pages.filter((p) => p && p.blob instanceof Blob && p.width > 0 && p.height > 0).slice(0, maxPages);
    return pages.length ? pages.map((p) => ({ ...p, pdf: !!p.pdf })) : null;
  } catch {
    return null;
  }
}

/* ---------- progress per letter (ticked steps, own deadline) ---------- */
const PROG = "yomu-progress-v1";

function allProgress(): Record<string, Progress> {
  try {
    const v = JSON.parse(localStorage.getItem(PROG) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function loadProgress(key: string): Progress {
  const p = allProgress()[key];
  return { done: Array.isArray(p?.done) ? p.done.map(Boolean) : [], own: typeof p?.own === "string" ? p.own : null, year: Number.isInteger(p?.year) ? p.year : null };
}

export function storeProgress(key: string, p: Progress): void {
  const all = allProgress();
  all[key] = p;
  try { localStorage.setItem(PROG, JSON.stringify(all)); } catch { /* ignore */ }
}

export function forgetProgress(key: string): void {
  const all = allProgress();
  delete all[key];
  try { localStorage.setItem(PROG, JSON.stringify(all)); } catch { /* ignore */ }
}

/* ---------- deadlines ---------- */
const DKEY = "yomu-deadlines-v1";
const PKEY = "yomu-keep-photos";

export function loadDeadlines(): Deadline[] {
  try {
    const v = JSON.parse(localStorage.getItem(DKEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function storeDeadlines(list: Deadline[]): void {
  try { localStorage.setItem(DKEY, JSON.stringify(list)); } catch { /* ignore */ }
}

/**
 * Whether to keep letter photos on this device. null = not asked yet: the first answer asks
 * "Keep this letter on this phone?" Nothing is kept until the user says yes (shared phones).
 */
export function loadKeepPhotos(): boolean | null {
  try {
    const v = localStorage.getItem(PKEY);
    return v === "yes" ? true : v === "no" ? false : null;
  } catch {
    return false;
  }
}

export function storeKeepPhotos(v: boolean): void {
  try { localStorage.setItem(PKEY, v ? "yes" : "no"); } catch { /* ignore */ }
}

/** Random per-browser ID sent with readings, used only by the server's rate limit. */
export function deviceId(): string {
  try {
    let id = localStorage.getItem("yomu-device");
    if (!id) { id = newId(); localStorage.setItem("yomu-device", id); }
    return id;
  } catch {
    return "";
  }
}

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
