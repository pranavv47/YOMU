import type { Metadata } from "next";
import { SITE, missingSiteDetails } from "@/lib/site";
import { PRIVACY } from "@/lib/content";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Yomu does with your letter photos, what stays on your phone, and where your data goes."
};

if (missingSiteDetails().length) {
  console.warn(`Yomu privacy policy: fill in ${missingSiteDetails().join(", ")} (SITE_* environment variables, see .env.example) before going public.`);
}

const or = (v: string) => v.trim() || "[to be added]";

/**
 * Plain-English privacy policy. Every statement here matches what the code does;
 * if you change how data is handled, change this page in the same commit.
 * Not legal advice: have it checked by a lawyer familiar with Japan's APPI before launch.
 */
export default function Privacy() {
  const email = SITE.contactEmail.trim();
  return (
    <main>
      <section className="band page-head">
        <div className="wrap">
          <h1>Safe and secure by design.</h1>
          <p className="lead">Your letters are about your money, your home and your health. Yomu is built so they stay yours.</p>
          <div className="grid4">
            {PRIVACY.map(([t, d]) => (
              <div key={t}>
                <div className="lock" aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                </div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    <section className="band alt policy" aria-labelledby="policy-h">
      <div className="wrap narrow">
        <h2 id="policy-h" className="policy-title">Privacy policy</h2>
        <p className="muted">Last updated {SITE.policyDate}</p>

        <h3>The short version</h3>
        <ul>
          <li>No account, no name, no email. No cookies for tracking, no analytics, no ads.</li>
          <li>To read a letter, your photos are sent to Anthropic’s Claude API in the <b>United States</b>. Yomu’s server does not keep them. Anthropic deletes them within 30 days and does not use them to train its AI.</li>
          <li>Letters, deadlines and progress you keep stay in <b>your browser on your phone</b>. You can delete them at any time.</li>
          <li>Cover your My Number and bank account numbers before you take a photo.</li>
        </ul>

        <h3>Who runs Yomu</h3>
        <p>
          Operator: {or(SITE.operator)}<br />
          Representative: {or(SITE.representative)}<br />
          Address: {or(SITE.address)}<br />
          Privacy contact: {email ? <a href={`mailto:${email}`}>{email}</a> : "[to be added]"}
        </p>
        <p lang="ja" className="jp">
          運営者：{or(SITE.ja.operator)}<br />
          代表者：{or(SITE.ja.representative)}<br />
          所在地：{or(SITE.ja.address)}<br />
          個人情報に関するお問い合わせ：{email || "[未定]"}
        </p>

        <h3>What Yomu handles, and why</h3>
        <div className="items">
          <div className="item">
            <h4>Photos or PDF pages of your letter, shrunk on your phone first (location data removed)</h4>
            <p><b>Why:</b> To read the letter and tell you what it means and what to do</p>
            <p><b>Where it goes, how long it stays:</b> Sent through Yomu’s server to Anthropic’s Claude API (USA). Yomu’s server holds them in memory only while reading: never written to disk or logged. Anthropic deletes them within 30 days (see below).</p>
          </div>
          <div className="item">
            <h4>The answer (type of letter, steps, deadline, amount)</h4>
            <p><b>Why:</b> To show it to you</p>
            <p><b>Where it goes, how long it stays:</b> Sent back to your phone. Not stored on Yomu’s server.</p>
          </div>
          <div className="item">
            <h4>Letters you choose to keep, deadlines you save, steps you tick, a deadline you set</h4>
            <p><b>Why:</b> So you can come back to them</p>
            <p><b>Where it goes, how long it stays:</b> Only in your browser on your phone. Photos are kept only if you say yes when asked. Delete one or all in “My letters”.</p>
          </div>
          <div className="item">
            <h4>Pages you are still adding (not yet read)</h4>
            <p><b>Why:</b> So they aren’t lost if your phone reloads the page</p>
            <p><b>Where it goes, how long it stays:</b> Only in your browser. Deleted after the letter is read, when you tap Start over, or after 24 hours.</p>
          </div>
          <div className="item">
            <h4>A random ID for this browser, and your internet (IP) address</h4>
            <p><b>Why:</b> To stop abuse: a limit on readings per minute</p>
            <p><b>Where it goes, how long it stays:</b> The ID stays in your browser. Yomu’s rate-limit store keeps only a one-way scrambled (hashed) form of the ID and address, with a count, for about 2 minutes. A site-wide daily count holds no personal data.</p>
          </div>
          <div className="item">
            <h4>Standard request details (IP address, time, browser type)</h4>
            <p><b>Why:</b> Running and securing the website</p>
            <p><b>Where it goes, how long it stays:</b> Recorded by our hosting provider, Vercel, in its request logs for a short period, as set by Vercel. Yomu does not log your photos or answers.</p>
          </div>
        </div>
        <p>
          Yomu uses this information only for the purposes above. We do not sell it, share it for advertising, or use it to build a
          profile of you.
        </p>

        <h3>Sending your photos to the United States</h3>
        <p>
          Reading a letter means sending its photos to a company in a foreign country. Under Japan’s Act on the Protection of Personal
          Information (Article 28), we ask for your consent first. Each time you read a letter, the screen says the photos are sent to
          Anthropic in the USA. By tapping <b>Read letter</b> you agree to this. If you don’t agree, don’t read the letter with Yomu.
        </p>
        <ul>
          <li><b>Recipient:</b> Anthropic, PBC (United States), which provides the Claude AI that reads the letter.</li>
          <li>
            <b>The United States’ system:</b> the USA has no single, general privacy law like Japan’s. There are federal laws for
            specific sectors (for example, health and financial information), and some states have their own laws, such as the
            California Consumer Privacy Act. Rights such as asking a company to disclose or delete your data may not be the same as in
            Japan. Japan’s Personal Information Protection Commission publishes a summary:{" "}
            <a href="https://www.ppc.go.jp/enforcement/infoprovision/laws/offshore_report_america/" rel="noreferrer">外国制度（アメリカ合衆国）</a>.
          </li>
          <li>
            <b>Anthropic’s safeguards:</b> under its commercial terms, Anthropic does not train its AI on what Yomu sends. It deletes
            inputs and outputs within 30 days. It may keep them for up to 2 years if its automated safety systems flag a request under
            its usage policy, or longer where the law requires. See{" "}
            <a href="https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-commercial-api-data" rel="noreferrer">Anthropic’s data retention</a>{" "}
            and <a href="https://www.anthropic.com/legal/commercial-terms" rel="noreferrer">commercial terms</a>.
          </li>
          <li>
            <b>Hosting:</b> the website runs on Vercel, Inc. (United States). The part that reads letters runs in Vercel’s Tokyo region.
          </li>
        </ul>

        <h3>Sensitive letters</h3>
        <p>
          Some letters contain sensitive information, such as health, pension or residence details. Only photograph what you need
          Yomu to read. Cover your My Number (個人番号), bank account and card numbers. For visa, legal and medical letters, Yomu helps you
          understand the letter, but please check with a professional or your city office.
        </p>

        <h3>Your choices and requests</h3>
        <ul>
          <li>Delete kept letters in <b>My letters</b> and saved deadlines in <b>Your deadlines</b>, or clear this site’s data in your browser settings.</li>
          <li>
            You can ask us to disclose, correct, stop using or delete personal information we hold about you. Yomu’s server keeps no
            photos, answers or names, so in most cases we hold nothing that identifies you. Contact us at the address above and we will
            reply as the law requires.
          </li>
        </ul>

        <h3>Security</h3>
        <p>
          Connections to Yomu are encrypted (HTTPS). The API key that lets Yomu use Claude stays on the server and is never sent to
          your phone. Photos are shrunk and stripped of location data on your phone before they are sent.
        </p>

        <h3>Changes</h3>
        <p>If we change how Yomu handles your information, we will update this page and the date at the top before the change takes effect.</p>
      </div>
    </section>
    </main>
  );
}
