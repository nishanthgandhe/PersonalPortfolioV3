"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import type { Link as ContactLink } from "@/lib/content/schema";
import NewChatButton from "./NewChatButton";
import { TABS, isActive } from "./tabs";
import styles from "./Sidebar.module.css";

export { TABS };

type Props = { name: string; tagline?: string; links: ContactLink[] };

export default function Sidebar({ name, tagline, links }: Props) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ y: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const active = navRef.current?.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
    setPill(active ? { y: active.offsetTop, h: active.offsetHeight } : null);
  }, [pathname]);

  return (
    <aside className={styles.side}>
      <div className={styles.me}>
        <b>{name}</b>
        {tagline && <span>{tagline}</span>}
      </div>
      <NewChatButton className={styles.newChat} />
      <nav ref={navRef} aria-label="Main" className={styles.nav} data-ready={pill ? "true" : undefined}>
        {pill && (
          <span
            className={styles.pill}
            aria-hidden="true"
            style={{ transform: `translateY(${pill.y}px)`, height: pill.h }}
          />
        )}
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={isActive(pathname, t.href) ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>
      <div className={styles.foot}>
        {links.map((l) => (
          <a key={l.href} href={l.href} {...(l.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
            {l.label}
          </a>
        ))}
      </div>
    </aside>
  );
}
