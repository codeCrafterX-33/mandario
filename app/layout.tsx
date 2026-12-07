import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { SiteChrome } from "@/components/site/SiteChrome";
import { SiteFooter } from "@/components/site/SiteFooter";
import { isClerkConfigured } from "@/lib/env-flags";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: process.env.NEXT_PUBLIC_APP_URL ? new URL(process.env.NEXT_PUBLIC_APP_URL) : undefined,
  openGraph: { type: "website", siteName: "Mandario", title: "Mandario | Chinese & HSK Practice", description: "Study Mandarin with lessons, vocabulary practice, and timed HSK mock exams." },
  applicationName: "Mandario",
  title: {
    default: "Mandario | Comprehensive Chinese & HSK Exam Prep",
    template: "%s | Mandario",
  },
  description:
    "Master Mandarin Chinese with real timed HSK 1–6 mock exams, listening audio drills, vocabulary flashcards, and grammar review.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const clerkEnabled = isClerkConfigured();

  const shell = (
    <body className="min-h-screen bg-paper text-ink antialiased">
      <SiteChrome clerkEnabled={clerkEnabled} footer={<SiteFooter />}>
        {children}
      </SiteChrome>
    </body>
  );

  return (
    <html lang="en" suppressHydrationWarning>
      {clerkEnabled ? <ClerkProvider>{shell}</ClerkProvider> : shell}
    </html>
  );
}
