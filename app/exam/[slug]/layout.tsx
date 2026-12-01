import type { ReactNode } from "react";
import { ExamAudioProvider } from "@/components/exam/ExamAudioProvider";

export default function ExamLayout({ children }: { children: ReactNode }) {
  return <ExamAudioProvider>{children}</ExamAudioProvider>;
}
