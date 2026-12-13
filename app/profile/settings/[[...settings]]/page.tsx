import { UserProfile } from "@clerk/nextjs";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";

export const metadata = { title: "Account Settings" };

export default async function AccountSettingsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in?redirect_url=/profile/settings");

  return (
    <main className="min-h-screen bg-paper px-5 py-12 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <Link className="text-sm font-bold text-vermilion-600" href="/profile" prefetch={false}>← Your dashboard</Link>
        <h1 className="mt-6 text-3xl font-black text-ink sm:text-4xl">Account settings</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-600">Manage your profile, email addresses, sign-in methods, and account security.</p>
        <div className="mt-8 flex justify-center">
          <UserProfile
            path="/profile/settings" routing="path"
            fallback={<WebScreenSkeleton variant="dashboard" className="w-full max-w-5xl" label="Loading account settings" />}
            appearance={{
              variables: { colorPrimary: "#c7472c", borderRadius: "1rem" },
              elements: { rootBox: "w-full max-w-5xl", cardBox: "w-full shadow-sm" },
            }}
          />
        </div>
      </div>
    </main>
  );
}
