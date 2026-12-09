import { NextResponse, type NextRequest } from "next/server";
import { ClaudeError, readLetterWithClaude, type LetterPage } from "@/lib/claude";
import { normalizeReading } from "@/lib/normalize";
import { dailyBudget, rateLimit } from "@/lib/rateLimit";
import type { ReadLetterResponse } from "@/lib/types";

export const runtime = "nodejs";
// Run the reading function in Tokyo (Vercel region hnd1): closest to users, and what the privacy policy says.
export const preferredRegion = "hnd1";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_PAGES = 8;
const MAX_BYTES_EACH = 1.5 * 1024 * 1024;  // the browser shrinks each page to about 450 KB first
const MAX_BYTES_TOTAL = 4.4 * 1024 * 1024; // stay under common serverless request limits (Vercel: 4.5 MB)
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type ImgType = (typeof TYPES)[number];

function reply(body: ReadLetterResponse, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * POST /api/read-letter  (multipart/form-data: image, width, height; repeat all three for each page)
 * Header x-yomu-device: random per-browser ID, used only for rate limiting.
 * Reads the letter with Claude and returns the action card.
 * The photos are held in memory only for this request: never stored, never logged.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  if (!(await rateLimit(ip, req.headers.get("x-yomu-device")))) {
    return reply({ ok: false, code: "rate_limited", error: "Too many letters in a short time. Wait a minute and try again." }, 429);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return reply({ ok: false, code: "bad_request", error: "Send the photo as form data." }, 400);
  }

  const files = form.getAll("image");
  const widths = form.getAll("width").map((v) => Math.round(Number(v)));
  const heights = form.getAll("height").map((v) => Math.round(Number(v)));
  if (!files.length) return reply({ ok: false, code: "bad_request", error: "No photo was sent." }, 400);
  if (files.length > MAX_PAGES) return reply({ ok: false, code: "bad_request", error: `Up to ${MAX_PAGES} pages per letter.` }, 400);
  if (widths.length !== files.length || heights.length !== files.length) {
    return reply({ ok: false, code: "bad_request", error: "Missing image size." }, 400);
  }

  let total = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    if (!(f instanceof File)) return reply({ ok: false, code: "bad_request", error: "No photo was sent." }, 400);
    if (!TYPES.includes(f.type as ImgType)) return reply({ ok: false, code: "bad_request", error: "Use a JPEG, PNG or WebP photo." }, 400);
    if (f.size > MAX_BYTES_EACH) return reply({ ok: false, code: "too_large", error: "That photo is too large. Try again; Yomu shrinks photos automatically." }, 413);
    const w = widths[i], h = heights[i];
    if (!(w > 0 && h > 0 && w <= 8000 && h <= 8000)) return reply({ ok: false, code: "bad_request", error: "Missing image size." }, 400);
    total += f.size;
  }
  if (total > MAX_BYTES_TOTAL) return reply({ ok: false, code: "too_large", error: "These photos are too large together. Try fewer pages." }, 413);

  // Site-wide daily cap: protects the API bill. Counted only for valid requests, just before the AI call.
  if (!(await dailyBudget())) {
    return reply({ ok: false, code: "rate_limited", error: "Yomu has reached today’s limit for reading letters. Please try again tomorrow." }, 503);
  }

  try {
    const pages: LetterPage[] = await Promise.all(
      (files as File[]).map(async (f, i) => ({
        base64: Buffer.from(await f.arrayBuffer()).toString("base64"),
        mediaType: f.type as ImgType,
        width: widths[i],
        height: heights[i]
      }))
    );
    const raw = await readLetterWithClaude(pages, req.signal);
    return reply({ ok: true, result: normalizeReading(raw, pages.map((p) => ({ width: p.width, height: p.height }))) });
  } catch (err) {
    if (err instanceof ClaudeError) {
      if (err.code === "not_configured") {
        return reply({ ok: false, code: "not_configured", error: "Letter reading isn’t set up on this server yet (missing API key)." }, 503);
      }
      if (err.code === "rate_limited") {
        return reply({ ok: false, code: "rate_limited", error: "Yomu is busy right now. Try again in a minute." }, 503);
      }
      return reply({ ok: false, code: "ai_error", error: "Yomu couldn’t read this photo. Try a clearer, flat photo in good light." }, 502);
    }
    console.error("[yomu] read-letter failed", err instanceof Error ? err.name : "unknown");
    return reply({ ok: false, code: "ai_error", error: "Something went wrong. Please try again." }, 500);
  }
}
