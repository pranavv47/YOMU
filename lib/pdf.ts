/**
 * PDFs (for example notices that arrive by email). Each page is drawn into an image on the
 * user's phone and joins the page tray like a photo, so reading, highlights, saving and limits
 * work the same way. The PDF file itself is never uploaded.
 *
 * Uses Mozilla pdf.js (legacy build, which also runs on older iPhones), loaded only when a PDF
 * is added. Its worker is copied to /public by scripts/copy-pdf-worker.mjs after npm install.
 */
import { encodeSource, type PreparedImage } from "./image";

export const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name || "");

export class PdfPasswordError extends Error {
  constructor() {
    super("password_protected");
    this.name = "PdfPasswordError";
  }
}

type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let lib: Promise<PdfJs> | null = null;

function loadPdfJs(): Promise<PdfJs> {
  lib ??= import("pdfjs-dist/legacy/build/pdf.mjs")
    .then((m) => {
      m.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return m;
    })
    .catch((e) => {
      lib = null;
      throw e;
    });
  return lib;
}

/** Render up to maxPages pages; total = the PDF's page count, so the caller can say if pages were left out. */
export async function pdfToPages(file: File, maxPages: number): Promise<{ pages: PreparedImage[]; total: number }> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise.catch((e: unknown) => {
      if (e && typeof e === "object" && (e as { name?: string }).name === "PasswordException") throw new PdfPasswordError();
      throw e;
    });
    const pages: PreparedImage[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, maxPages); n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(4, 1800 / Math.max(base.width, base.height)) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport, background: "rgb(255,255,255)" }).promise;
      pages.push(await encodeSource(canvas, canvas.width, canvas.height));
      page.cleanup();
    }
    return { pages, total: doc.numPages };
  } finally {
    await task.destroy();
  }
}
