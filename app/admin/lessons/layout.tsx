import type { ReactNode } from "react";
import "@/components/admin/lessons/lesson-editor.css";

export default function LessonAdminLayout({ children }: { children: ReactNode }) {
  return <main className="lesson-admin"><div className="lesson-admin__shell">{children}</div></main>;
}
