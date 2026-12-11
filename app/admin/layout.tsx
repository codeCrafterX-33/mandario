import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = { robots: { index: false, follow: false } };

const navLinks = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/lessons", label: "Course Lessons" },
  { href: "/admin/exams", label: "HSK Exams" },
  { href: "/admin/vocabulary", label: "Vocabulary" },
  { href: "/admin/users", label: "Users & Grants" },
  { href: "/admin/audit-logs", label: "Audit Logs" },
];

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdmin();

  return (
    <div className="min-h-screen bg-paper">
      <div className="border-b border-zinc-200 bg-white px-5 py-3 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4">
          <span className="text-xs font-black uppercase tracking-widest text-vermilion-600">
            Mandario Admin
          </span>
          <nav className="flex flex-wrap gap-3 text-sm font-semibold text-zinc-700">
            {navLinks.map((link) => (
              <Link
                className="rounded-full px-3 py-1 transition hover:bg-zinc-100 hover:text-ink"
                href={link.href}
                key={link.href}
              prefetch={false}>
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
      {children}
    </div>
  );
}
