/** Site text shared by several pages. */

/** Main navigation: one page each. */
export const NAV = [
  { href: "/", label: "Read a letter" },
  { href: "/why", label: "Why Yomu" },
  { href: "/privacy", label: "Privacy" },
  { href: "/letters", label: "Letters" },
  { href: "/cities", label: "For cities" }
] as const;

/** Old one-page anchors (yomu.jp/#why) → new pages, so shared links keep working. */
export const OLD_ANCHORS: Record<string, string> = { why: "/why", privacy: "/privacy", letters: "/letters", partners: "/cities" };

export const PRIVACY = [
  ["No account", "Open Yomu and read a letter. No sign-up, no email, no name."],
  ["Photo not stored on our server", "Our server passes your photo to the AI in memory and forgets it. The AI provider deletes it within 30 days and never trains on it."],
  ["Your phone, your copy", "Letters and deadlines you keep stay in this browser. Delete one or all at any time."],
  ["No guessing", "Every deadline and amount shows the Japanese words it came from. If Yomu can’t confirm it, it says “Check”."]
] as const;

/** The letters Yomu has clear action cards for. */
export const TYPES = [
  { jp: "住民税", en: "Resident tax", about: "The yearly city and prefectural tax bill. Usually paid in four instalments, each with its own payment slip." },
  { jp: "国民健康保険", en: "Health insurance", about: "Premium bills and reminders for National Health Insurance, for people not covered by an employer’s insurance." },
  { jp: "国民年金", en: "Pension", about: "Payment slips and notices for the National Pension, which residents aged 20 to 59 join. Students can apply to postpone payments." },
  { jp: "区役所・市役所", en: "Ward and city office", about: "Notices about your residence record, My Number card, child allowance and other city services." },
  { jp: "賃貸契約", en: "Landlord and rent", about: "Contract renewals, rent changes and notices from your landlord or management company." }
] as const;
