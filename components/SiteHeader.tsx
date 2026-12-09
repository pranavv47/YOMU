"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import HeaderDeadlines from "./HeaderDeadlines";
import { NAV } from "@/lib/content";

/**
 * Site header on every page. Desktop: a row of links. Phones (≤600 px): a Menu button that opens
 * the same links as large tap targets. The current page is marked for screen readers and styled as active.
 */
export default function SiteHeader() {
  const path = usePathname() || "/";
  const menu = useRef<HTMLDetailsElement>(null);

  // Close the phone menu after moving to another page, on Escape, or on a tap outside it.
  useEffect(() => { if (menu.current) menu.current.open = false; }, [path]);
  useEffect(() => {
    const close = (e: Event) => {
      const m = menu.current;
      if (!m?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !m.contains(e.target as Node)) {
        m.open = false;
        if (e instanceof KeyboardEvent) m.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("keydown", close);
    document.addEventListener("click", close);
    return () => { document.removeEventListener("keydown", close); document.removeEventListener("click", close); };
  }, []);

  const links = NAV.map((n) => (
    <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined}>{n.label}</Link>
  ));
  return (
    <header className="site">
      <nav className="nav" aria-label="Main">
        <Link className="logo" href="/"><span className="seal jp" lang="ja" aria-hidden="true">読</span>Yomu</Link>
        <div className="links">{links}</div>
        <HeaderDeadlines />
        <details className="navmenu" ref={menu}>
          <summary className="btn sm">Menu</summary>
          <div className="navmenu-panel">{links}</div>
        </details>
      </nav>
    </header>
  );
}
