import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Why Yomu",
  description: "Translation apps give you words. Yomu tells you what to do, by when and how much, with each fact shown on the letter."
};

const QUESTIONS = [
  ["What do I do?", "Numbered steps: Step 1, Step 2, Step 3. Tick them off as you go."],
  ["Am I in trouble?", "“Action needed” or “No action needed”, and what happens if you miss it."],
  ["By when?", "The deadline with the days left, only if the letter has one. Save it to your calendar in one tap, or set your own."],
  ["How much?", "The amount, with the Japanese words it came from, so you can check it on the letter."]
] as const;

const HOW = [
  ["Add your letter", "Take photos or add a PDF. Up to 8 pages: add the payment slip too."],
  ["Yomu reads it", "In seconds. It works out what the letter is, what you need to do, and any deadline and amount."],
  ["Check and act", "Tap a fact to see where it is on your letter. Follow the steps, save the deadline."]
] as const;

export default function Why() {
  return (
    <main>
      <section className="band page-head">
        <div className="wrap">
          <h1>An answer, not an essay.</h1>
          <p className="lead">
            Translation apps turn the words into English, but “resident tax, 4th period, payment deadline” still leaves you asking what to do.
            Yomu answers the four questions people actually ask: what do I do, am I in trouble, by when, how much.
          </p>
        </div>
      </section>

      <section className="band alt">
        <div className="wrap">
          <h2>The same letter, two ways</h2>
          <div className="compare">
            <figure>
              <figcaption>A translation app</figcaption>
              <div className="tr">
                “FY2026 City Prefectural Inhabitant Tax Tax Payment Notice (Ordinary Collection). Your city and prefectural inhabitant tax amount
                for FY2026 is as follows. Please pay by the payment deadline. Annual tax amount 74,400 yen. Term 1 June 30 paid. Term 2 August 31
                paid. Term 3 October 31 paid. Term 4 payment deadline Reiwa 8 December 28 18,600 yen. Places of payment financial institutions,
                convenience stores, smartphone payment. If the payment deadline is passed, delinquency charges may be incurred…”
              </div>
            </figure>
            <figure>
              <figcaption>Yomu</figcaption>
              <div className="mini">
                <p className="verdict">Pay ¥18,600 by December 28.</p>
                <span className="status red">Action needed</span>
                <ol>
                  <li>Take the slip to any convenience store.</li>
                  <li>Pay at the counter in cash.</li>
                  <li>Keep the stamped receipt.</li>
                </ol>
              </div>
            </figure>
          </div>
          <p className="note">Sample letter from a made-up city.</p>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>Four questions, answered first</h2>
          <div className="cards four">
            {QUESTIONS.map(([q, a]) => (
              <div className="card-s" key={q}><h3>{q}</h3><p>{a}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="band alt">
        <div className="wrap">
          <h2>How it works</h2>
          <ol className="how">
            {HOW.map(([t, d]) => (
              <li key={t}><h3>{t}</h3><p>{d}</p></li>
            ))}
          </ol>
          <h2 className="mt">What Yomu won’t do</h2>
          <ul className="plain-list">
            <li><b>Guess.</b> If a deadline or amount can’t be confirmed on the letter, Yomu says “Check” instead of making one up.</li>
            <li><b>Replace a professional.</b> For visa, legal and medical letters it helps you understand them, then tells you to check with your city office or an expert.</li>
            <li><b>Keep your letter without asking.</b> After reading, a letter is kept on your phone only if you say yes. <Link href="/privacy">How Yomu keeps letters private</Link></li>
          </ul>
          <p className="cta-row"><Link className="btn pri" href="/">Read a letter</Link></p>
        </div>
      </section>
    </main>
  );
}
