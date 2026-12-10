export const TABS = [
  { href: "/", label: "Ask me" },
  { href: "/projects", label: "Projects" },
  { href: "/experience", label: "Experience" },
  { href: "/about", label: "About me" },
] as const;

/** Resume is a download, not a page: it sits under the tabs and is never the active one. */
export const RESUME = { href: "/resume.pdf", label: "Resume" } as const;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
