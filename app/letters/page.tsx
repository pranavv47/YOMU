import type { Metadata } from "next";
import Link from "next/link";
import { TYPES } from "@/lib/content";

export const metadata: Metadata = {
  title: "Letters",
  description: "The Japanese letters Yomu knows best: resident tax, health insurance, pension, ward and city office, landlord and rent."
};

const TIPS = [
  "Lay the letter flat in good light, with the whole page in the frame.",
  "Add every page, and the payment slip (納付書) if there is one.",
  "Cover your My Number (個人番号) and bank or card numbers first.",
  "A PDF from email works too: Yomu reads up to 8 pages."
] as const;

export default function Letters() {
  return (
    <main>
      <section className="band page-head">
        <div className="wrap">
          <h1>Letters Yomu knows best</h1>
          <p className="lead">Clear action cards for the five letters that confuse people most. Any other letter gets a short summary.</p>
        </div>
      </section>

      <section className="band alt">
        <div className="wrap">
          <div className="cards types-x">
            {TYPES.map((t) => (
              <div className="card-s" key={t.en}>
                <b className="jp" lang="ja">{t.jp}</b>
                <h3>{t.en}</h3>
                <p>{t.about}</p>
              </div>
            ))}
            <div className="card-s other">
              <b>Something else?</b>
              <h3>Any other letter</h3>
              <p>Yomu still tells you what it is, whether you need to act, and any deadline or amount it can confirm.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>For the best answer</h2>
          <ul className="plain-list">
            {TIPS.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <p className="cta-row"><Link className="btn pri" href="/">Read a letter</Link></p>
        </div>
      </section>
    </main>
  );
}
