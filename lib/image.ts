/**
 * Shrinks a photo in the browser before it is sent: long edge ≤ 1800 px, JPEG, about 450 KB or less.
 * Smaller uploads are faster on mobile data, cost less to read, and stay under
 * Claude's high-resolution limit (2,576 px long edge), so box coordinates match.
 * Re-encoding through a canvas also drops EXIF data such as GPS location.
 */
export type PreparedImage = { blob: Blob; width: number; height: number };

const MAX_EDGE = 1800;
const TARGET_BYTES = 450 * 1024; // 8 pages ≈ 3.6 MB: under Vercel's 4.5 MB request limit

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith("image/")) throw new Error("not_image");
  const bitmap = await loadBitmap(file);
  try {
    return await encodeSource(bitmap.source, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

/** Draw any image source (photo, PDF page canvas) to a JPEG page within the size budget. */
export async function encodeSource(source: CanvasImageSource, srcWidth: number, srcHeight: number): Promise<PreparedImage> {
  // Lower quality, then size, until the page is under TARGET_BYTES (text stays readable).
  let edge = MAX_EDGE, quality = 0.85;
  for (let attempt = 0; ; attempt++) {
    const scale = Math.min(1, edge / Math.max(srcWidth, srcHeight));
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no_canvas");
    ctx.fillStyle = "#fff"; // transparent PNGs become white paper, not black
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", quality));
    if (!blob) throw new Error("encode_failed");
    if (blob.size <= TARGET_BYTES || attempt >= 5) return { blob, width, height };
    if (quality > 0.7) quality -= 0.08;
    else edge = Math.round(edge * 0.85);
  }
}

type Loaded = { source: CanvasImageSource; width: number; height: number; close: () => void };

async function loadBitmap(file: File): Promise<Loaded> {
  if ("createImageBitmap" in window) {
    try {
      // imageOrientation applies the phone's rotation so the letter is upright.
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch { /* fall back to <img> (e.g. older Safari) */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error("decode_failed"));
      i.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}
