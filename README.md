# Yomu (読む)

Yomu explains Japanese official letters to foreign residents in plain English. Take a photo of a letter from city hall, the tax office or a landlord, and Yomu answers in one card: **what is it, what do I need to do (a numbered checklist), by when and how much** (when the letter says). Each deadline and amount shows the Japanese words it came from and a box on the photo, so the reader can check it.

Built by Team CTRL. Next.js 15 (App Router) + TypeScript + the Claude API.

## What it does

| Feature | How |
| --- | --- |
| Add letter photos or PDFs | "Take photo" (rear camera on phones), "Choose photos or PDF" (several at once) or drag and drop, into a page tray you can reorder; up to 8 pages per letter. PDF pages are drawn into images on the phone (pdf.js), so the PDF file itself is never uploaded; password-protected PDFs get a clear message |
| AI reading | `POST /api/read-letter` sends the photo to Claude (vision + structured JSON output) |
| Action card | One-line answer, plain meaning, facts, "if you miss it", "ask a professional" warning |
| Action needed = steps | "Action needed" lists every step as Step 1, Step 2, … (up to 6) with tick boxes; the badge shows "2 of 4 steps done". Ticks are saved on the device |
| Deadline only if printed | The deadline row appears only when the letter has a deadline. If it has none, the reader can pick their own date, which works with saving and calendars and is labelled "your own date" |
| Show source | Each fact shows the Japanese quote; deadline/amount get a box drawn on the photo |
| No guessing | A deadline or amount is only shown as fact if the AI quoted it from the letter; otherwise "Check" |
| My letters | Photos + readings kept in the browser's IndexedDB, shown as a gallery; delete one or all; can be turned off |
| Deadlines | Saved in localStorage; add to Google Calendar (link) or Apple/Outlook/Android (.ics with reminders 3 days and 1 day before) |
| Accessibility | Text contrast 8.5:1 or more; button and chip edges at least 3:1; 44px touch targets; Japanese marked `lang="ja"`; answer line is a heading; keyboard-friendly calendar menu (Escape closes); animation off with reduced motion |
| Phone layout | "Read your letter" is the full-width main button; samples sit in one sideways-scrolling row, so the answer starts in the first screen |
| Samples | Four letters from a made-up city to try without a photo or API key (one has no deadline) |

## Brand

**Brand words:** safe, fast, secure.

| Role | Value |
| --- | --- |
| Primary colour | White `#FFFFFF` (cards, letter, header) |
| Secondary colour | Beige `#EDE3D3` (secondary buttons, highlights) |
| Neutral / background | Light beige `#F7F2EA` |
| Text | Warm ink `#2B2620`; muted `#6B6257` |
| Status only | Red (overdue / urgent), amber (action needed), green (done) |
| Heading font | Stone Serif (fallback: Source Serif 4, loaded from Google Fonts) |
| Subheading font | Akzidenz-Grotesk (fallback: Helvetica Neue / Helvetica) — labels, navigation, buttons |
| Body and caption font | Arial |
| Primary button | Rectangle, 8 px rounded corners, ink fill, white text |
| Secondary button | Rectangle, 8 px rounded corners, beige fill, ink text |

All colours and fonts are CSS variables at the top of `app/globals.css`; a dark version of the same palette is included.

**Using the real Stone and Akzidenz fonts:** both are commercial fonts (ITC Stone from Monotype, Akzidenz-Grotesk from Berthold), so they can't be loaded for free. After buying a web-font licence, put the `.woff2` files in `public/fonts/` and add `@font-face` rules named `"Stone Serif"` and `"Akzidenz-Grotesk"` to `app/globals.css` (or use `next/font/local`). The font settings already list them first, so nothing else needs to change.

## Phone edge cases handled

| Situation | What Yomu does |
| --- | --- |
| Signal drops mid-reading (train, subway) | Photo is kept; "Try again" resends it. Offline is detected up front, and Yomu retries by itself when the signal returns. After 30 s it says "Still reading…" |
| Letter has several pages or a payment slip | Pick several photos at once (or take them one by one) into a page tray; reorder or remove pages, then "Read letter (n pages)". Up to 8 pages, read together in one request. The AI flags missing pages ("Add pages" reopens the tray), and with no deadline found it says "No deadline found in this photo. Check the other pages and any payment slip", never "no deadline on this letter" |
| Back button / switching apps | Each screen has a history entry: Back goes answer → photo screen → samples. Leaving mid-reading asks first; coming back after switching apps retries automatically |
| Many people on one internet address | Rate limit is per device (random ID in the browser, 6/min) with a high ceiling per address (60/min) |
| Blurry, dark or cut-off photo | "Retake photo" prompt at the top of the card; photo tips on the upload screen; the answer line is softened if a deadline or amount could not be confirmed |
| Personal details, shared phone | My Number warning is a bold line by the buttons; letters are only kept on the phone after the user says yes once |
| Opened inside LINE, Instagram or Facebook | Banner explaining how to open in Safari or Chrome to keep deadlines |
| Small phone, large text | No sideways scrolling at 320 px with 130 % text; the letter grows to full height so the page scrolls as one |
| Phone reloads the page while the user fetches the next page (camera, Files, Mail) | The page tray is kept in this browser (IndexedDB) for 24 hours and comes back with "Welcome back: your n pages are still here" and a Start over button. Restored only on the photo screen or via "Read your letter", never on the home page (shared phones). Deleted after a reading or on Start over; never uploaded |
| AI converts an era date wrongly (令和8年 → 2025) or misreads the day | The server reads every date in the Japanese text the deadline was quoted from (令和/平成/昭和, R9.1.31, 元年, western years, full-width digits) and corrects the AI's date to match. If the quote holds several dates and the AI's matches none, the deadline shows as "Not confirmed" with Check. A corrected date also rewrites the answer line (lib/dates.ts `checkDeadline`) |

## Run it locally

Requires Node.js 22.13 or newer (pdf.js needs it to install). `npm install` also copies the pdf.js worker to `public/pdf.worker.min.mjs` (see `scripts/copy-pdf-worker.mjs`); if PDF upload ever fails with a worker error, run `npm run postinstall`.

```bash
npm install
cp .env.example .env.local     # then paste your API key into .env.local
npm run dev                    # http://localhost:3000
```

Get an API key in the Claude Console: https://platform.claude.com → API keys. Without a key, the samples still work and uploads show "Letter reading isn't set up on this server yet".

To test on your phone on the same Wi-Fi: `npm run dev -- -H 0.0.0.0`, then open `http://<your-computer's-IP>:3000`. (The camera button needs HTTPS on some phones; deploying is easiest.)

## Before going public: checklist

1. **Operator details.** Set `SITE_OPERATOR`, `SITE_REPRESENTATIVE`, `SITE_ADDRESS`, `SITE_CONTACT_EMAIL` and the `_JA` versions (see `.env.example`) in `.env.local` and in Vercel's Environment Variables. They are kept out of Git on purpose, so the repository can be public. Until they are filled in (no `[brackets]` left), `/privacy` flags them and the build prints a warning.
2. **Privacy policy.** `/privacy` describes exactly what this code does (photos to Anthropic in the USA, deleted within 30 days and never used for training; nothing stored on Yomu's server; on-device storage; hashed rate-limit counters). It follows the consent route of Japan's APPI Article 28: it names the country, summarises the US system, and lists Anthropic's safeguards. It is not legal advice; have it checked by a lawyer who knows the APPI. If you change how data is handled, change the page in the same commit.
3. **Spending cap.** In the Claude Console, set a monthly spend limit for your API key. Then set `DAILY_READ_LIMIT` (below) to match.
4. **Shared rate-limit storage.** Create a free Upstash Redis database (region: Tokyo, `ap-northeast-1`) and add its two REST variables (below). Without it, each server copy on Vercel counts separately and the limits are weak.
5. **Fonts.** The site uses free stand-ins until you buy web licences for Stone and Akzidenz-Grotesk (see Fonts below).
6. **Hosting plan.** Check that Vercel's plan fits Yomu: the free Hobby plan's terms are aimed at personal use, so a team or company project may need Pro.

## Deploy (Vercel)

1. Push this folder to a GitHub repository (never commit `.env.local`).
2. Import it at https://vercel.com/new.
3. Add environment variables: `ANTHROPIC_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `DAILY_READ_LIMIT`, the `SITE_*` operator details, and optionally the others in `.env.example`.
4. Deploy. The reading function runs in Vercel's Tokyo region (`preferredRegion = "hnd1"` in the route), on Node.js with a 60-second limit.
5. Test on a phone with a real letter: read one, check `/privacy`, and try 7 readings in a minute (the 7th should say "Too many letters").

Any Node host works (`npm run build && npm start`).

## Abuse protection

`lib/rateLimit.ts` applies three limits before a letter is sent to Claude:

| Limit | Default | Setting |
| --- | --- | --- |
| Per device (random browser ID) | 6 a minute | `RATE_LIMIT_PER_MINUTE` |
| Per internet address (many people can share one in Japan) | 60 a minute | `RATE_LIMIT_PER_ADDRESS_PER_MINUTE` |
| Whole site, per day (Japan time) | 500 readings | `DAILY_READ_LIMIT` |

The daily cap protects the API bill even if someone scripts around the other two. Set it from your budget: a letter costs roughly 1–4 US cents (about ¥2–6), more for many pages. Over the cap, readers see "Yomu has reached today's limit" and their pages stay on their phone.

Counters live in Upstash Redis when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set (Vercel's `KV_REST_API_URL` / `KV_REST_API_TOKEN` also work), over its REST API, with no extra package. If Redis is missing or unreachable, the limiter falls back to the server copy's memory and logs a warning once. It never blocks everyone because of a storage outage. Keys are one-way hashed: raw IP addresses and device IDs are never stored.

## Fonts

Brand: Heading = Stone, Subheading = Akzidenz-Grotesk, Body and captions = Arial. Stone and Akzidenz-Grotesk are commercial, so free stand-ins are used until you license them:

| Brand font | Stand-in now | Why |
| --- | --- | --- |
| Stone | Source Serif 4 | calm, low-contrast serif |
| Akzidenz-Grotesk | Archivo | open grotesque modelled on early grotesques like Akzidenz |
| Arial | Arial, or Arimo where the phone has no Arial (most Android phones) | Arimo has Arial's exact letter widths |

`next/font` downloads the stand-ins at build time and serves them from Yomu's own domain, so visitors' phones never contact Google. To switch to the licensed fonts: buy web licences, put the `.woff2` files in `public/fonts/` (file names in `public/fonts/brand.css`), and set `BRAND_FONTS=1`. No code change is needed.

## Project structure

```
app/
  layout.tsx              shared header and footer, fonts (stand-ins + licensed-font switch), metadata
  page.tsx                Read a letter (/): hero + the reader
  why/page.tsx            Why Yomu (/why)
  privacy/page.tsx        Privacy (/privacy): the four safety points + the full policy (operator details from lib/site.ts)
  letters/page.tsx        Letters (/letters)
  cities/page.tsx         For cities (/cities)
  globals.css             all styles (brand colours and type at the top)
  api/read-letter/route.ts  validates the upload, rate-limits, calls Claude, returns the card
components/
  SiteHeader.tsx          nav on every page; a Menu button on phones; marks the current page
  SiteFooter.tsx          footer on every page
  OldAnchors.tsx          old one-page links (yomu.jp/#why) open the new pages
  YomuApp.tsx             main client app: state, upload flow, saving; keeps its place in memory when you visit another page
  LetterView.tsx          the letter pane: sample HTML with highlights, or the photo with boxes
  AnswerCard.tsx          the action card
  UploadBox.tsx           take/choose/drop a photo
  MyLetters.tsx           on-device gallery
  Deadlines.tsx           saved deadlines + calendar export
lib/
  claude.ts               Claude API call (plain fetch, server only)
  prompt.ts               system prompt + JSON schema for the reading
  normalize.ts            turns the AI reading into a safe card ("Check" rules live here)
  image.ts                shrinks photos and PDF pages in the browser (≤1800 px, ~450 KB JPEG, strips EXIF/GPS)
  pdf.ts                  turns PDF pages into page images in the browser (pdf.js, legacy build for older iPhones)
  storage.ts              IndexedDB letters + localStorage deadlines
  calendar.ts             Google Calendar link + .ics builder
  samples.ts              sample letters (made-up city)
  rateLimit.ts            per-device, per-address and daily limits (Upstash Redis or memory)
  site.ts                 operator details for the privacy policy (read from SITE_* environment variables)
  content.ts              navigation, letter types and privacy points shared by pages
  dates.ts, types.ts
```

## How the AI part works

1. The browser shrinks each page to at most 1800 px on the long edge and about 450 KB as JPEG, so 8 pages stay under Vercel's 4.5 MB request limit. This keeps uploads small on mobile data, removes EXIF data such as GPS location, and stays under Claude's 2,576 px high-resolution limit so the box coordinates line up with the photo.
2. `/api/read-letter` checks type and size, then calls the Messages API with model `claude-sonnet-5-5`, the image as a base64 block, and `output_config.format` set to a JSON schema (`lib/prompt.ts`). Structured outputs guarantee the reply parses.
3. The prompt makes Claude quote the exact Japanese text for the deadline and amount, give a pixel box around it, convert 令和 dates, and pick the next unpaid installment.
4. `lib/normalize.ts` is the safety net. A deadline is only shown if the date is valid **and** a quote exists; the same for the amount. If the AI claimed one without a quote, the card shows "Check" and the verdict is softened. Boxes outside the image are dropped.

Docs: [Vision](https://platform.claude.com/docs/en/build-with-claude/vision) · [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) · [Claude Sonnet 5.5](https://platform.claude.com/docs/en/models/sonnet-5-5/overview)

**Cost:** each 1800 px page is roughly 3,000–4,000 input tokens, plus a short reply; a 3-page letter is roughly three times a 1-page one. At Sonnet 5.5's $2 / $10 per million tokens that is roughly 1–4 US cents per letter, depending on how much the model thinks. For a cheaper pilot, set `ANTHROPIC_MODEL=claude-haiku-5-5` and compare accuracy on your test letters first.

## Privacy design

- No accounts, no cookies, no analytics.
- The server never writes the photo to disk and never logs request content; error logs contain only status codes.
- API responses are sent with `Cache-Control: no-store`.
- Letters and deadlines the user keeps live only in their browser (IndexedDB / localStorage). "Keep new letters on this device" can be switched off; "Delete all letters" clears them.
- Calendar events contain only the letter type, date and amount.
- Rate limiting hashes IP addresses; raw IPs are not stored.

**Before a public launch, check these with someone qualified (this is not legal advice):**
- Japan's personal-information law (APPI) has rules on sending personal data to a provider outside Japan. Letters contain names and addresses, so you will likely need clear user consent and disclosure that photos are processed by Anthropic (USA). Add a consent line next to the upload button.
- Confirm Anthropic's current commercial terms and data-retention policy for API inputs, and state them accurately on the privacy section.
- Write a privacy policy and terms page that say Yomu is not legal, tax, medical or immigration advice.

## Before production

- **Rate limiting:** `lib/rateLimit.ts` (per device + per address) is in memory per server instance. On serverless hosting, replace it with a shared store (e.g. Upstash Redis) and consider a CAPTCHA (e.g. Cloudflare Turnstile) to protect your API budget.
- **Spending limits:** set a monthly limit in the Claude Console.
- **Accuracy testing:** collect 20–30 real letters (with personal details covered) across the five launch types and check the deadline, amount and action against what a Japanese reader says. Your v0.1 success bar: the reader can say what it is, whether to act and by when in under one minute, in 4 of 5 tests, and 0 deadlines or amounts shown without a source.
- **Languages:** the prompt asks for English; adding a `language` field to the request is a small change.

## Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm start          # run the production build
npm run typecheck  # TypeScript check
```
