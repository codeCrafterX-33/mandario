import { AdminNavigation } from "@/components/admin/AdminNavigation";
import { requireAdmin } from "@/lib/admin-auth";
import "./admin-workspace.css";

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireAdmin();
  return (
    <div className="mandario-admin">
      <a className="admin-skip" href="#admin-work-area">Skip admin navigation</a>
      <AdminNavigation />
      <div id="admin-work-area" tabIndex={-1}>{children}</div>
    </div>
  );
}
