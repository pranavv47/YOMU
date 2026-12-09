"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { OLD_ANCHORS } from "@/lib/content";

/** Yomu used to be one page: links like yomu.jp/#why now open the Why Yomu page. */
export default function OldAnchors() {
  const router = useRouter();
  useEffect(() => {
    const to = OLD_ANCHORS[window.location.hash.slice(1)];
    if (to) router.replace(to);
  }, [router]);
  return null;
}
