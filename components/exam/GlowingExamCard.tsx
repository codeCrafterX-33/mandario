"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

const gradient = "linear-gradient(137deg, #FF3D77 0%, #FFB1CE 45%, #FF9D3C 100%)";
const statGradient = "linear-gradient(137deg, #E44747 0%, #F3B6B6 52%, #C93636 100%)";

export function GlowingExamCard({
  children,
  variant = "default",
}: {
  children: ReactNode;
  variant?: "default" | "stat";
}) {
  const reducedMotion = useReducedMotion();
  const isStat = variant === "stat";
  const cardGradient = isStat ? statGradient : gradient;

  return (
    <motion.div
      className={`relative isolate w-full ${isStat ? "h-full" : "mx-auto mt-6"}`}
      initial={reducedMotion ? false : { opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: "easeOut", delay: 0.1 }}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 opacity-60 ${isStat ? "rounded-3xl" : "rounded-[40px]"}`}
        style={{ background: cardGradient, filter: isStat ? "blur(24px)" : "blur(45px)" }}
      />
      <div
        className={`relative z-10 h-full overflow-hidden border-solid border-transparent text-white selection:bg-white/20 ${isStat ? "rounded-3xl border-[3px]" : "rounded-[40px] border-8"}`}
        style={{ background: `linear-gradient(#1A1A1C, #1A1A1C) padding-box, ${cardGradient} border-box` }}
      >
        <div className={`flex h-full w-full flex-col ${isStat ? "min-h-32 justify-between p-5 sm:p-6" : "p-7 sm:p-10"}`}>{children}</div>
      </div>
    </motion.div>
  );
}
