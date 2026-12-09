import Link from "next/link";
import { Fragment, type ReactNode } from "react";

const TOKEN = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

function safeHref(href: string) {
  return /^(\/(?![\/\\])|https:\/\/|mailto:)/.test(href) ? href : undefined;
}

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      out.push(<b key={`${key}b${i++}`}>{m[1]}</b>);
    } else {
      const href = safeHref(m[3]);
      if (!href) out.push(m[2]);
      else if (href.startsWith("/")) out.push(<Link key={`${key}a${i++}`} href={href}>{m[2]}</Link>);
      else out.push(<a key={`${key}a${i++}`} href={href} target="_blank" rel="noreferrer">{m[2]}</a>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Minimal, HTML-free rendering for answer text: paragraphs, line breaks, **bold** and safe [links](...). */
export function renderText(text: string): ReactNode {
  return text.split(/\n{2,}/).map((para, p) => (
    <p key={p}>
      {para.split("\n").map((line, l) => (
        <Fragment key={l}>
          {l > 0 && <br />}
          {inline(line, `${p}.${l}.`)}
        </Fragment>
      ))}
    </p>
  ));
}
