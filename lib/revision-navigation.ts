export function revisionBookHref(lessonSlug: string, returnTo?: string) {
  const path = `/learn/revision/${lessonSlug}`;
  return returnTo ? `${path}?${new URLSearchParams({ returnTo })}` : path;
}

export function revisionReturnLink(lessonSlug: string, returnTo: string | string[] | undefined) {
  if (typeof returnTo !== "string" || !returnTo.startsWith("/")) return null;
  const origin = "https://revision.local";
  if (!URL.canParse(returnTo, origin)) return null;
  const url = new URL(returnTo, origin);
  if (url.origin !== origin) return null;

  const href = url.pathname + url.search;
  if (url.pathname === `/learn/${lessonSlug}`) return { href, label: "Back to lesson" };
  if (url.pathname === "/profile/notes") return { href, label: "Back to study notes" };
  if (/^\/profile\/notes\/[a-zA-Z0-9_-]+$/.test(url.pathname)) {
    return { href, label: "Back to study note" };
  }
  return null;
}
