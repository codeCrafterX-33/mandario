import type { Metadata } from "next";
import { Instrument_Serif, JetBrains_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { SiteChrome } from "@/components/site/SiteChrome";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { isClerkConfigured } from "@/lib/env-flags";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  display: "swap",
  preload: false,
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-instrument",
  weight: "400",
});

const jetbrainsMono = JetBrains_Mono({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600"],
});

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
    <html
      className={`${instrumentSerif.variable} ${jetbrainsMono.variable}`}
      lang="en"
      suppressHydrationWarning
    >
      {clerkEnabled ? <ClerkProvider>{shell}</ClerkProvider> : shell}
    </html>
  );
}
