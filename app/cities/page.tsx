import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "For cities",
  description: "City offices, universities, employers and real-estate agencies can offer Yomu free to the foreign residents they serve."
};

const WHO = [
  ["City and ward offices", "Residents understand routine letters at home, before they come to the counter."],
  ["Universities and language schools", "International students get clear steps for pension, health insurance and tax letters."],
  ["Employers", "New staff from abroad can handle their own city and tax letters with confidence."],
  ["Real-estate agencies", "Tenants understand renewal and rent notices, and city letters after moving in."]
] as const;

const FIT = [
  ["Nothing to install", "Yomu opens in the phone’s browser. Share it as a link or a QR code."],
  ["No account", "Residents don’t sign up or give a name or email."],
  ["Private by design", "Letters aren’t stored on Yomu’s server. What residents keep stays on their phone."],
  ["Checkable answers", "Every deadline and amount points to where it is on the letter."]
] as const;

export default function Cities() {
  const email = SITE.contactEmail.trim();
  return (
    <main>
      <section className="band page-head">
        <div className="wrap">
          <h1>Free for residents. Offered by people they trust.</h1>
          <p className="lead">
            City offices, universities, employers and real-estate agencies offer Yomu to the foreign residents they serve, so newcomers get clear
            answers without queuing at a counter.
          </p>
        </div>
      </section>

      <section className="band alt">
        <div className="wrap">
          <h2>Who offers Yomu</h2>
          <div className="cards four">
            {WHO.map(([t, d]) => <div className="card-s" key={t}><h3>{t}</h3><p>{d}</p></div>)}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>Why it fits</h2>
          <div className="cards four">
            {FIT.map(([t, d]) => <div className="card-s" key={t}><h3>{t}</h3><p>{d}</p></div>)}
          </div>
          <p className="muted narrow">
            Read <Link href="/privacy">how Yomu handles letters</Link>.
          </p>
          <div className="cta-row">
            <Link className="btn pri" href="/">Try it with a sample letter</Link>
            {email && <a className="btn" href={`mailto:${email}?subject=Yomu%20for%20our%20residents`}>Talk to us: {email}</a>}
          </div>
        </div>
      </section>
    </main>
  );
}
