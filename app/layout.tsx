import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { SiteChrome } from "@/components/site/SiteChrome";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { isClerkConfigured } from "@/lib/env-flags";
import "./globals.css";

export const metadata: Metadata = {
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
      <SiteChrome clerkEnabled={clerkEnabled} footer={<SiteFooter />} header={<SiteHeader />}>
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
