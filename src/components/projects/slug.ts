/** `/projects/heimdall` → "heimdall"; anything else → undefined. */
export function projectSlugFromPath(pathname: string): string | undefined {
  const m = /^\/projects\/([^/]+)\/?$/.exec(pathname);
  return m ? decodeURIComponent(m[1]) : undefined;
}
