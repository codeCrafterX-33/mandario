"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

const sections = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/lessons", label: "Course Lessons" },
  { href: "/admin/exams", label: "HSK Exams" },
  { href: "/admin/vocabulary", label: "Vocabulary" },
  { href: "/admin/users", label: "Users & Grants" },
  { href: "/admin/audit-logs", label: "Audit Logs" },
] as const;

export function AdminNavigation() {
  const pathname = usePathname() || "/admin";
  const current = sections.find(section => section.href !== "/admin" &&
    (pathname === section.href || pathname.startsWith(section.href + "/"))) ?? sections[0];
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt === pathname;

  return <nav className="admin-nav" aria-label="Administration">
    <div className="admin-nav__inner">
      <div className="admin-nav__identity">
        <span className="admin-nav__seal" lang="zh-Hans" aria-hidden="true">印</span>
        <span>Admin workspace</span>
      </div>
      <button type="button" className="admin-nav__toggle" aria-controls="admin-section-links"
        aria-expanded={open} onClick={() => setOpenedAt(open ? null : pathname)}>
        <span className="sr-only">Admin sections: </span>{current.label}<ChevronDown aria-hidden="true" size={16} />
      </button>
      <ul id="admin-section-links" className="admin-nav__links" data-open={open}>
        {sections.map(section => <li key={section.href}>
          <Link href={section.href} prefetch={false}
            aria-current={section === current ? (pathname === section.href ? "page" : "location") : undefined}
            onClick={() => setOpenedAt(null)}>{section.label}</Link>
        </li>)}
      </ul>
    </div>
  </nav>;
}
