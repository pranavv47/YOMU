import Link from "next/link";
import { NAV } from "@/lib/content";

export default function SiteFooter() {
  return (
    <footer className="band alt">
      <div className="wrap">
        <nav className="foot-links" aria-label="Footer">
          {NAV.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}
        </nav>
        <p><b>Yomu</b> by Team CTRL. Sample letters come from a made-up city and are not real documents.</p>
        <p className="muted">
          Yomu explains letters; it is not legal, tax, medical or immigration advice. For visa, legal or medical letters, ask a professional or
          your city office. Always check the deadline and amount against the original letter.
        </p>
      </div>
    </footer>
  );
}
