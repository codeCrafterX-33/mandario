import type { useSSO } from "@clerk/clerk-expo";

export const waitingForSignIn =
  "Still connecting to your account. Please try again in a moment.";

export async function googleSignIn(
  start: ReturnType<typeof useSSO>["startSSOFlow"],
) {
  try {
    const result = await start({
      strategy: "oauth_google",
      redirectUrl: "mandario://sso-callback",
    });
    if (result.createdSessionId && result.setActive) {
      await result.setActive({ session: result.createdSessionId });
      return null;
    }
    if (result.authSessionResult === null) return waitingForSignIn;
    if (["dismiss", "cancel"].includes(result.authSessionResult?.type ?? ""))
      return "Google sign-in was cancelled.";
    return "Google sign-in needs another step. Try signing in with your email instead.";
  } catch (error) {
    const code = (error as { errors?: { code?: string }[] } | null)?.errors?.[0]
      ?.code;
    if (code === "native_api_disabled")
      return "Mobile sign-in is unavailable. Please reopen Mandario and try again.";
    if (code?.includes("redirect"))
      return "Google couldn’t return to Mandario. Try signing in with your email.";
    if (error instanceof TypeError)
      return "Couldn’t reach Google sign-in. Check your connection and try again.";
    return "Google sign-in didn’t finish. Try again or use your email.";
  }
}
