import "server-only";
import { letterSchema, systemPrompt, type RawReading } from "./prompt";
import { todayInJapan } from "./dates";

/**
 * Calls the Claude Messages API with one letter photo and returns the parsed reading.
 * Uses plain fetch (no SDK) so there is no version drift; see
 * https://platform.claude.com/docs/en/build-with-claude/vision and
 * https://platform.claude.com/docs/en/build-with-claude/structured-outputs
 *
 * Privacy: the image exists only in memory for this request. Nothing is written to disk or logged.
 */

export class ClaudeError extends Error {
  constructor(public code: "not_configured" | "ai_error" | "rate_limited", message: string) {
    super(message);
  }
}

type MediaType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export type LetterPage = { base64: string; mediaType: MediaType; width: number; height: number };

/** Reads one letter from one or more photos (pages in order). */
export async function readLetterWithClaude(pages: LetterPage[], signal?: AbortSignal): Promise<Partial<RawReading>> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new ClaudeError("not_configured", "ANTHROPIC_API_KEY is not set");

  const body = {
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
    max_tokens: 8000,
    system: systemPrompt(todayInJapan()),
    messages: [
      {
        role: "user",
        content: [
          ...pages.flatMap((p, i) => [
            { type: "text", text: `Page ${i + 1} of ${pages.length} (${p.width}x${p.height} pixels):` },
            { type: "image", source: { type: "base64", media_type: p.mediaType, data: p.base64 } }
          ]),
          {
            type: "text",
            text: `Read this letter${pages.length > 1 ? ` (${pages.length} pages)` : ""}. Reply with the JSON reading only.`
          }
        ]
      }
    ],
    output_config: { format: { type: "json_schema", schema: letterSchema } }
  };

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": process.env.ANTHROPIC_VERSION || "2026-10-21"
    },
    body: JSON.stringify(body),
    signal,
    cache: "no-store"
  });

  if (res.status === 429 || res.status === 529) throw new ClaudeError("rate_limited", `Claude API busy (${res.status})`);
  if (!res.ok) {
    // Log only the status and error type, never the request (it contains the letter).
    let type = "";
    try { type = ((await res.json()) as { error?: { type?: string } })?.error?.type ?? ""; } catch { /* ignore */ }
    console.error(`[yomu] Claude API error ${res.status} ${type}`);
    throw new ClaudeError("ai_error", `Claude API error ${res.status}`);
  }

  const data = (await res.json()) as { stop_reason?: string; content?: Array<{ type: string; text?: string }> };
  if (data.stop_reason === "refusal") throw new ClaudeError("ai_error", "The AI declined to read this image");
  if (data.stop_reason === "max_tokens") throw new ClaudeError("ai_error", "The reading was cut off");

  const text = (data.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
  try {
    return JSON.parse(text) as Partial<RawReading>;
  } catch {
    throw new ClaudeError("ai_error", "The AI reply was not valid JSON");
  }
}
