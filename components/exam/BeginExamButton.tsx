"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { beginExam } from "@/app/exam/[slug]/start/actions";

export function BeginExamButton({ slug, retake }: { slug: string; retake: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const destination = await beginExam(slug);
      // Navigate in the browser so the host need not fetch its own redirect page.
      window.location.assign(destination);
    } catch {
      setError("We couldn’t open your exam. Try again to resume your attempt.");
      setPending(false);
    }
  }

  return <div>
    <button type="button" disabled={pending} onClick={() => void start()} className="inline-flex items-center gap-2 rounded-full bg-[#e44747] px-7 py-3.5 text-base font-bold text-white transition hover:brightness-95 disabled:opacity-50">
      {pending ? "Opening exam…" : retake ? "Begin Retake" : "Begin Exam"} <ArrowRight size={18} />
    </button>
    {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
  </div>;
}
