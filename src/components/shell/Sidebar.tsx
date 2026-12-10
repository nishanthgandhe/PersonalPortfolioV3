"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import type { Link as ContactLink } from "@/lib/content/schema";
import { ContactIcons, DownloadIcon } from "./icons";
import NewChatButton from "./NewChatButton";
import { RESUME, TABS, isActive } from "./tabs";
import styles from "./Sidebar.module.css";

export { TABS };

type Props = { name: string; tagline?: string; links: ContactLink[] };

export default function Sidebar({ name, tagline, links }: Props) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const [mark, setMark] = useState<{ x: number; y: number; w: number } | null>(null);

  // The mark sits just under the active tab's label and slides when the tab changes.
  useLayoutEffect(() => {
    const active = navRef.current?.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
    const label = active?.querySelector("span");
    setMark(
      active && label
        ? { x: active.offsetLeft + label.offsetLeft, y: active.offsetTop + label.offsetTop + label.offsetHeight + 3, w: label.offsetWidth }
        : null,
    );
  }, [pathname]);

  return (
    <aside className={styles.side}>
      <div className={styles.me}>
        <b>{name}</b>
        {tagline && <span>{tagline}</span>}
      </div>
      <NewChatButton className={styles.newChat} />
      <nav ref={navRef} aria-label="Main" className={styles.nav} data-ready={mark ? "true" : undefined}>
        {mark && (
          <span
            className={styles.mark}
            data-tab-mark
            aria-hidden="true"
            style={{ transform: `translate(${mark.x}px, ${mark.y}px) scaleX(${mark.w / 100})` }}
          />
        )}
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={isActive(pathname, t.href) ? "page" : undefined}>
            <span>{t.label}</span>
          </Link>
        ))}
        <a href={RESUME.href} download className={styles.resume}>
          <DownloadIcon /><span>{RESUME.label}</span>
        </a>
      </nav>
      <ContactIcons links={links} className={styles.foot} />
    </aside>
  );
}
