import YomuApp from "@/components/YomuApp";
import OldAnchors from "@/components/OldAnchors";

/** Read a letter: the reader itself. Why Yomu, Privacy, Letters and For cities have their own pages. */
export default function Home() {
  return (
    <main>
      <OldAnchors />
      <section className="band hero" id="read">
        <div className="wrap">
          <h1>Know what your Japanese letter wants, in one minute.</h1>
          <p className="lead">
            Take a photo of a letter from city hall, the tax office or your landlord. Yomu tells you what it is and what to do
            <span className="more">, with each fact shown on the letter so you can check it</span>. Answers in seconds; your letter stays private.
          </p>
          <YomuApp />
        </div>
      </section>
    </main>
  );
}
