"use client";

import { usePathname } from "next/navigation";
import { LithoHeader } from "@/components/litho/LithoHeader";

type SiteChromeProps = {
  header: React.ReactNode;
  clerkEnabled: boolean;
  footer: React.ReactNode;
  children: React.ReactNode;
};

export function SiteChrome({ footer, children, clerkEnabled }: SiteChromeProps) {
  const pathname = usePathname() || "/";

  if (pathname === "/" || pathname === "/hsk-exams" || pathname.startsWith("/hsk-exams/")) {
    return (
      <>
        <LithoHeader clerkEnabled={clerkEnabled} />
        {children}
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <LithoHeader clerkEnabled={clerkEnabled} />
      <div className="flex-1 pt-16">{children}</div>
      {footer}
    </div>
  );
}
