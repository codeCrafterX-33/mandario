export function getSafeAuthRedirect(
  value: string | string[] | undefined,
  fallback = "/",
) {
  const redirectUrl = Array.isArray(value) ? value[0] : value;

  if (!redirectUrl || !redirectUrl.startsWith("/") || redirectUrl.startsWith("//")) {
    return fallback;
  }

  return redirectUrl;
}
