/**
 * Instructions and output schema for reading a letter with Claude.
 * The schema uses Claude's structured outputs (output_config.format = json_schema),
 * so the reply is always valid JSON in this exact shape.
 * Supported schema features: objects need additionalProperties:false; no min/max keywords.
 */

export function systemPrompt(todayJapan: string): string {
  return `You are Yomu, an assistant that explains Japanese official letters to foreign residents of Japan who cannot read formal Japanese.

The reader's questions are always: What is this? Do I have to do anything? Am I in trouble? By when? How much?
Answer those in plain, short English. Never write long paragraphs. Use everyday words; when a Japanese term matters (for example 延滞金), give it once in brackets.

Accuracy rules. These matter more than being helpful:
- Only state facts that are printed on the letter in the photo. Never guess a deadline, amount, sender or consequence.
- For the deadline and the amount, copy the exact Japanese text you read them from into "quote", and give the pixel box around that text. If you cannot read it clearly, set found to false, leave quote empty, and add the part to unreadable_parts.
- Convert Japanese era dates: 令和N年 = year 2018+N (令和8年 = 2026). 平成N年 = year 1988+N.
- If there are several deadlines (for example installments), use the next unpaid one that has not passed. Today in Japan is ${todayJapan}.
- If several amounts appear, use the amount the reader must pay now (for example the 合計 or this period's amount), not the yearly total.
- Steps: every action the reader must take, in order, as many as the letter needs (1 to 6). Each step is one short imperative sentence the reader can tick off. Base them on the letter (payment places, forms to fill, documents to bring, who to call). If nothing needs doing, return an empty list and set action_required to false.
- Only report a deadline if the letter prints one. Many letters have none; then set deadline.found to false. Never invent a date.
- Set needs_professional to true for letters about visa or residence status (在留資格, 入管), court, police, legal disputes, debt collection by a company, or medical test results. Give the reason in one short sentence.
- If the image is not a letter or document, set is_letter to false and explain in verdict.
- You may get several photos, in order. Usually they are pages of ONE letter, but people sometimes add pages of different letters by mistake. In "letters", list each separate letter with its 1-based photo numbers. A payment slip (納付書), envelope or enclosed form belongs to the letter it goes with. If every photo belongs to one letter, return one item listing all of them.
- Set more_pages to true if the letter seems to continue on a page you were not given (for example 裏面, 次ページ, 別紙) or refers to an enclosed payment slip (納付書) or form that is not in the photos. Missing pages often hold the deadline or amount.
- Coordinates: pixels of the photo the text is on, origin at its top-left. A box is [x0, y0, x1, y1] around the quoted text, and "page" is the 1-based number of that photo. Use [0,0,0,0] and page 0 when there is no box.

verdict: at most 12 words, starting with what to do. Examples: "Pay ¥18,600 by December 28." / "You're fine. No action needed." / "Send the form back by January 15."
plain_meaning: one sentence a newcomer understands, e.g. "Resident tax is the yearly local tax on last year's income."`;
}

const box = {
  type: "array",
  description: "[x0, y0, x1, y1] in image pixels around the quoted text; [0,0,0,0] if none",
  items: { type: "integer" }
} as const;

export const letterSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "is_letter", "more_pages", "letters", "type_en", "jp_title", "sender_en", "plain_meaning", "action_required", "verdict",
    "deadline", "amount", "steps", "if_missed", "needs_professional", "professional_reason", "unreadable_parts"
  ],
  properties: {
    is_letter: { type: "boolean" },
    more_pages: { type: "boolean", description: "True if a page or enclosed payment slip seems to be missing from the photos" },
    letters: {
      type: "array",
      description: "Each separate letter in the photos and its 1-based photo numbers; one item when all photos are one letter",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type_en", "pages"],
        properties: {
          type_en: { type: "string", description: "Short English name of this letter" },
          pages: { type: "array", items: { type: "integer" } }
        }
      }
    },
    type_en: { type: "string", description: "Short English name of the letter, max 6 words" },
    jp_title: { type: "string", description: "The document's Japanese title as printed, or empty" },
    sender_en: { type: "string", description: "Who sent it, in English, or empty if not printed" },
    plain_meaning: { type: "string" },
    action_required: { type: "boolean" },
    verdict: { type: "string" },
    deadline: {
      type: "object",
      additionalProperties: false,
      required: ["found", "date", "quote", "page", "box"],
      properties: {
        found: { type: "boolean" },
        date: { type: "string", description: "YYYY-MM-DD, or empty if not found" },
        quote: { type: "string", description: "Exact Japanese text the date was read from" },
        page: { type: "integer", description: "1-based photo number the quote is on; 0 if none" },
        box
      }
    },
    amount: {
      type: "object",
      additionalProperties: false,
      required: ["found", "yen", "quote", "page", "box"],
      properties: {
        found: { type: "boolean" },
        yen: { type: "integer", description: "Amount to pay now in yen; 0 if not found or free" },
        quote: { type: "string", description: "Exact Japanese text the amount was read from" },
        page: { type: "integer", description: "1-based photo number the quote is on; 0 if none" },
        box
      }
    },
    steps: { type: "array", description: "Ordered actions the reader must take, 1 to 6, or empty if none", items: { type: "string" } },
    if_missed: { type: "string", description: "One sentence on what the letter says happens if ignored, or empty" },
    needs_professional: { type: "boolean" },
    professional_reason: { type: "string" },
    unreadable_parts: { type: "array", items: { type: "string" } }
  }
} as const;

/** Raw shape Claude returns (before validation). */
export type RawReading = {
  is_letter: boolean;
  more_pages: boolean;
  letters: { type_en: string; pages: number[] }[];
  type_en: string;
  jp_title: string;
  sender_en: string;
  plain_meaning: string;
  action_required: boolean;
  verdict: string;
  deadline: { found: boolean; date: string; quote: string; page?: number; box: number[] };
  amount: { found: boolean; yen: number; quote: string; page?: number; box: number[] };
  steps: string[];
  if_missed: string;
  needs_professional: boolean;
  professional_reason: string;
  unreadable_parts: string[];
};
