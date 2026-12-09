"use client";

import { useEffect, useState } from "react";
import { loadDeadlines } from "@/lib/storage";

export const DEADLINES_EVENT = "yomu:deadlines";

/** "Your deadlines (n)" shortcut in the header, shown only when the user has saved deadlines. */
export default function HeaderDeadlines() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const update = () => setCount(loadDeadlines().length);
    update();
    window.addEventListener(DEADLINES_EVENT, update);
    window.addEventListener("storage", update); // another tab changed them
    return () => {
      window.removeEventListener(DEADLINES_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);

  if (!count) return null;
  return <a className="dl-link" href="/#deadlines">Your deadlines ({count})</a>;
}
