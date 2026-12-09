/** A rectangle on the letter image, in pixels of the image that was sent to the AI. */
export type Box = { x0: number; y0: number; x1: number; y1: number; page?: number }; // page: 0-based index of the photo

/** One fact on the answer card. Tapping it shows where it is on the letter. */
export type Fact = {
  key: string;            // "kind" | "deadline" | "amount" | "from" | sample-specific keys
  label: string;          // "Deadline"
  value: string;          // "December 28, 2026"
  quote?: string;         // the Japanese words on the letter this came from
  box?: Box;              // where it is on an uploaded photo (approximate)
  check?: boolean;        // true = could not be confirmed on the letter: show "Check"
};

/** Everything the answer card needs. Same shape for samples and uploaded letters. */
export type LetterResult = {
  source: "sample" | "upload";
  isLetter: boolean;
  type: string;           // "Resident tax bill"
  jpTitle: string;        // "住民税 納税通知書"
  from: string;
  plain: string;          // one-sentence plain meaning
  action: boolean;        // must the reader do something?
  verdict: string;        // "Pay ¥18,600 by December 28."
  deadline: string | null;  // YYYY-MM-DD, only when confirmed on the letter
  amountYen: number | null; // only when confirmed on the letter
  steps: string[];
  ifMissed: string;
  needsPro: boolean;
  proReason: string;
  unreadable: string[];
  facts: Fact[];
  morePages?: boolean;    // the letter seems to continue on a page or payment slip not in the photos
  /** Set when the photos hold 2+ different letters: each letter's name and 0-based photo indexes. */
  split?: { type: string; pages: number[] }[];
  /** Loop 3: the letter prints no year next to the deadline; Yomu assumed the next such date. */
  yearAssumed?: boolean;
  /** The user chose to read photos of different letters together anyway. */
  mixedWarning?: boolean;
  pages?: { width: number; height: number }[]; // size of each photo the AI saw, in order
  image?: { width: number; height: number };   // older saved letters (one photo)
};

/** The reader's own progress on one letter: ticked steps and a deadline they picked. Kept on the device. */
export type Progress = { done: boolean[]; own: string | null; year?: number | null }; // year: chosen when the letter prints none

/** What the API route returns. */
export type ReadLetterResponse =
  | { ok: true; result: LetterResult }
  | { ok: false; error: string; code: "bad_request" | "too_large" | "rate_limited" | "ai_error" | "not_configured" };
