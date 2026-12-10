"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Link as ContactLink } from "@/lib/content/schema";
import { ContactIcons, DownloadIcon } from "./icons";
import NewChatButton from "./NewChatButton";
import { RESUME, TABS, isActive } from "./tabs";
import styles from "./MobileNav.module.css";

export default function MobileNav({ name, links = [] }: { name: string; links?: ContactLink[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={styles.bar}>
      <Link href="/" className={styles.name} onClick={() => setOpen(false)}>{name}</Link>
      <button
        type="button"
        className={styles.menu}
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => setOpen((o) => !o)}
      >
        Menu
      </button>
      <nav id="mobile-nav" aria-label="Main" className={styles.panel} data-open={open ? "true" : "false"}>
        <NewChatButton className={styles.newChat} onDone={() => setOpen(false)} />
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={isActive(pathname, t.href) ? "page" : undefined}
            onClick={() => setOpen(false)}
          >
            {t.label}
          </Link>
        ))}
        <a href={RESUME.href} download className={styles.resume} onClick={() => setOpen(false)}>
          <DownloadIcon /><span>{RESUME.label}</span>
        </a>
        <ContactIcons links={links} className={styles.icons} />
      </nav>
    </header>
  );
}
