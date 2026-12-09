/**
 * Operator details shown on the Privacy page (/privacy) and the For cities page (/cities).
 * Japan's personal information law (APPI) expects the operator's name, address and representative,
 * and a contact for privacy requests.
 *
 * They come from environment variables, not from this file, so personal details never go into the
 * Git repository (which may be public). Set them in .env.local for local work and in your hosting
 * settings (Vercel > Project > Settings > Environment Variables) for the live site. See .env.example.
 *
 * Anything empty or still containing "[...]" is flagged: the policy shows "[to be added]" (or the
 * text as is) and the build prints a warning until it is filled in.
 */
const env = (k: string) => (process.env[k] ?? "").trim();

export const SITE = {
  operator: env("SITE_OPERATOR"),
  representative: env("SITE_REPRESENTATIVE"),
  address: env("SITE_ADDRESS"),
  contactEmail: env("SITE_CONTACT_EMAIL"),
  /** The same details in Japanese, shown under the English ones. */
  ja: {
    operator: env("SITE_OPERATOR_JA"),
    representative: env("SITE_REPRESENTATIVE_JA"),
    address: env("SITE_ADDRESS_JA")
  },
  policyDate: "2026-12-09"
};

const unfinished = (v: string) => !v.trim() || /\[[^\]]*\]/.test(v);

export const missingSiteDetails = () =>
  [
    ...(["operator", "representative", "address", "contactEmail"] as const).filter((k) => unfinished(SITE[k])),
    ...(["operator", "representative", "address"] as const).filter((k) => unfinished(SITE.ja[k])).map((k) => `ja.${k}`)
  ];
