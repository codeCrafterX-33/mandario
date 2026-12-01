import { SignIn } from "@clerk/nextjs";
import { AuthUnavailable } from "@/components/auth/AuthUnavailable";
import { isClerkConfigured } from "@/lib/env-flags";
import { getSafeAuthRedirect } from "@/lib/auth-redirect";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect_url?: string | string[] }>;
}) {
  if (!isClerkConfigured()) return <AuthUnavailable />;

  const { redirect_url } = await searchParams;
  const fallbackRedirectUrl = getSafeAuthRedirect(redirect_url, "/profile/access");

  return (
    <main className="flex min-h-[80vh] items-center justify-center bg-paper px-4 py-12">
      <SignIn
        appearance={{
          options: {
            logoImageUrl: "/images/mandario/mandario-logo.svg",
            logoLinkUrl: "/",
          },
        }}
        fallbackRedirectUrl={fallbackRedirectUrl}
      />
    </main>
  );
}
