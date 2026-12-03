const SAFE_REDIRECT_ORIGIN = "https://mandario.local";

export function getSafeAuthRedirect(
  value: string | string[] | undefined,
  fallback = "/",
) {
  const redirectUrl = Array.isArray(value) ? value[0] : value;

  if (
    !redirectUrl ||
    !redirectUrl.startsWith("/") ||
    redirectUrl.startsWith("//") ||
    redirectUrl.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(redirectUrl)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(redirectUrl, SAFE_REDIRECT_ORIGIN);
    if (parsed.origin !== SAFE_REDIRECT_ORIGIN) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
