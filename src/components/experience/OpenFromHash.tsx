"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Opens the job named in the URL hash (links from chat sources), then brings it into view. */
export default function OpenFromHash() {
  const pathname = usePathname();
  useEffect(() => {
    function open() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const details = id ? document.getElementById(id)?.querySelector("details") : null;
      if (!details) return;
      details.open = true;
      details.parentElement?.scrollIntoView({ block: "start" });
    }
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [pathname]);
  return null;
}
