# Yomu (読む)

Yomu explains Japanese official letters in plain English for foreign residents of Japan. Someone takes a photo of a letter (or adds a PDF), and Yomu answers four questions: **what do I do, am I in trouble, by when, how much**. The answer is an action card: what the letter is, numbered steps, and the deadline and amount if the letter has them. Each fact is shown on the letter so the reader can check it.

Built by Team CTRL. Free for residents; paid for by partners (city offices, universities, employers, real-estate agencies).

## Product rules (do not break these)

- **Never invent a deadline or amount.** Each one must be tied to Japanese text quoted from the letter. If it can't be confirmed, show **"Check"**. Never show a best guess. These rules live in `lib/normalize.ts`.
- **The quote beats the AI.** `checkDeadline()` in `lib/dates.ts` reads the dates in the quoted Japanese (令和/平成/昭和, R9.1.31, 元年, full-width digits) and corrects the AI's date. A date printed without a year uses the next such date and is labelled, with a year chooser.
- **Action needed means steps.** Show "Step 1, Step 2…", not just a deadline. Show a deadline only if the letter has one; otherwise the reader may set their own.
- **Safety note.** For visa, legal and medical letters, say to ask a professional or the city office.
- **Short answers.** Plain English, numbered steps, no long paragraphs.

## Privacy rules

- Letter photos are **never stored or logged on the server**. The API route holds them in memory only while reading.
- Anything kept stays **on the user's device** (IndexedDB / localStorage). Letters are kept only if the user says yes.
- **No accounts, analytics, ads or tracking cookies.**
- **No personal data or secrets in Git.** The API key and operator details (`SITE_*`) are environment variables. `.env.local` is git-ignored; `.env.example` lists every variable with empty values.
- If a change alters how data is handled, **update `/privacy` (`app/privacy/page.tsx`) in the same pull request**.

## Tools

- **Next.js 15** (App Router) + **React 19** + **TypeScript**. Node **22.13 or newer** (pdf.js needs it).
- **Claude API**, called with plain `fetch` from `lib/claude.ts`, with structured JSON output. The prompt and schema are in `lib/prompt.ts`.
- **pdf.js** (`pdfjs-dist`, legacy build) turns PDF pages into images in the browser. `npm install` copies its worker to `public/` (`scripts/copy-pdf-worker.mjs`).
- **Upstash Redis** (REST) for shared rate limits and the daily cap. Without it, limits fall back to memory.
- **Vercel** for hosting. The reading function runs in Tokyo (`hnd1`).

```bash
npm install          # also copies the pdf.js worker
cp .env.example .env.local   # then fill in values
npm run dev          # http://localhost:3000
npm run typecheck
npm run lint
npm run build
```

## Folders

```
app/
  page.tsx                 / Read a letter: hero + the reader
  why/ letters/ cities/    /why, /letters, /cities
  privacy/page.tsx         /privacy: safety points + full privacy policy
  layout.tsx               shared header/footer, fonts, metadata
  globals.css              all styles; brand colours and type at the top
  api/read-letter/route.ts validates upload, rate-limits, calls Claude, returns the card
components/
  YomuApp.tsx              the reader: upload flow, page tray, answers, saving
  AnswerCard.tsx           the action card
  LetterView.tsx           the letter with highlights / photo with boxes
  UploadBox.tsx            take/choose/drop photos and PDFs
  SiteHeader.tsx, SiteFooter.tsx, OldAnchors.tsx, MyLetters.tsx, Deadlines.tsx, CalendarMenu.tsx, HeaderDeadlines.tsx
lib/
  claude.ts, prompt.ts     AI call and prompt/schema
  normalize.ts, dates.ts   AI output -> safe card; date rules
  image.ts, pdf.ts         shrink photos, render PDF pages (in the browser)
  storage.ts               on-device storage (letters, page tray, deadlines, progress)
  rateLimit.ts             per-device, per-address and daily limits
  calendar.ts              Google Calendar link + .ics
  site.ts                  operator details (from SITE_* env vars)
  content.ts, samples.ts, types.ts
public/fonts/brand.css     licensed fonts slot (BRAND_FONTS=1)
```

## Brand

- **Words:** safe, fast, secure.
- **Colours:** background white, text black, primary beige, secondary light beige.
- **Type:**
  - Headings: Stone (stand-in: Source Serif 4)
  - Subheadings: Akzidenz-Grotesk (stand-in: Archivo)
  - Body and captions: Arial (Arimo where a phone has no Arial)
- **Buttons:** primary and secondary are both rectangles with rounded corners.

## Team rules

1. **`main` is protected.** Work on a branch and open a pull request. No force-pushes, never delete `main`.
2. **One change per pull request.** Say what was wrong before, what changed, and how it was tested.
3. **Phone first.** Check every change at 390 px wide: no sideways scrolling, tap targets at least 44 px, works one-handed.
4. **Run `npm run typecheck` and `npm run build` before opening a pull request.** There are no automated tests in the repo yet. Until there are, test the reader by hand: a sample letter, an upload, a PDF, Back/Forward, and a reload while adding pages.
5. **Keep the product and privacy rules above.** A change that could show an unconfirmed deadline or amount, or store a photo on the server, is not merged.
6. **Never commit secrets or personal data:** API keys, `.env.local`, real letters, names or addresses.

## Who owns what

| Area | Owner |
| --- | --- |
| Product and roadmap (PRD, user interviews, partners) | Pranav Jain |
| Letter reading (`lib/prompt.ts`, `lib/normalize.ts`, `lib/dates.ts`) | Pranav Jain |
| Website and design (`app/`, `components/`, `globals.css`) | Pranav Jain |
| Privacy and legal (`/privacy`, operator details) | Pranav Jain |
| Hosting, API key, budget (Vercel, Anthropic, Upstash) | Pranav Jain |

Add teammates here as Team CTRL grows. The owner of an area reviews pull requests that touch it.
