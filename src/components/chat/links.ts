/** True for pages of this site (client-side navigation); false for files, mail and other sites. */
export function isAppRoute(href: string): boolean {
  if (!href.startsWith("/") || href.startsWith("//")) return false;
  const path = href.split(/[?#]/)[0];
  return !/\.[a-z0-9]+$/i.test(path);
}
