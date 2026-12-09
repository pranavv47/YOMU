import type { Metadata, Viewport } from "next";
import { Archivo, Arimo, Source_Serif_4, Zen_Kaku_Gothic_New } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

/*
 * Brand type: Heading = Stone, Subheading = Akzidenz-Grotesk, Body and captions = Arial.
 *
 * Stone and Akzidenz-Grotesk are commercial fonts. Until you buy web licences, free stand-ins are used:
 *   Stone            -> Source Serif 4 (similar calm, low-contrast serif)
 *   Akzidenz-Grotesk -> Archivo (an open grotesque modelled on early grotesques like Akzidenz)
 *   Arial            -> Arial where the phone has it; Arimo (same letter widths as Arial) where it doesn't, e.g. most Android phones
 * next/font downloads these when the site is built and serves them from Yomu's own domain,
 * so visitors' phones never contact Google.
 *
 * Licensed fonts: put the .woff2 files in public/fonts/ (names in public/fonts/brand.css) and set
 * BRAND_FONTS=1 in the hosting settings. brand.css then loads "Yomu Stone" and "Yomu Akzidenz",
 * which come first in --f-head and --f-sub (globals.css). No code change needed.
 */
const heading = Source_Serif_4({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-head-fallback", display: "swap" });
const sub = Archivo({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-sub-free", display: "swap" });
// Not preloaded: only phones without Arial download it.
const body = Arimo({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-body-free", display: "swap", preload: false });
const jp = Zen_Kaku_Gothic_New({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-jp", display: "swap", preload: false });
const brandFonts = process.env.BRAND_FONTS === "1";

export const metadata: Metadata = {
  title: { default: "Yomu — Japanese letters explained in plain English", template: "%s — Yomu" },
  description:
    "Take a photo of a Japanese official letter. Yomu tells you what it is, the steps to take, and the deadline and amount when the letter has them, with each fact shown on the letter.",
  applicationName: "Yomu",
  robots: { index: true, follow: true }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
  colorScheme: "light"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${heading.variable} ${sub.variable} ${body.variable} ${jp.variable}`}>
      {brandFonts && (
        <head>
          <link rel="stylesheet" href="/fonts/brand.css" />
        </head>
      )}
      <body>
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
