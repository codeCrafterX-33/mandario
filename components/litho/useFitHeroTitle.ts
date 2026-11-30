"use client";

import { useEffect } from "react";

export function useFitHeroTitle(
  titleRef: React.RefObject<HTMLHeadingElement | null>,
  depKey?: string,
) {
  useEffect(() => {
    let cancelled = false;

    const fitTitle = () => {
      const h1 = titleRef.current;
      if (!h1 || !h1.parentElement) return;
      const parentStyle = window.getComputedStyle(h1.parentElement);
      const padLeft = parseFloat(parentStyle.paddingLeft) || 0;
      const padRight = parseFloat(parentStyle.paddingRight) || 0;
      const availableWidth = h1.parentElement.clientWidth - padLeft - padRight;
      const prevDisplay = h1.style.display;
      h1.style.display = "inline-block";
      h1.style.setProperty("--fit", "100px");
      const measuredWidth = h1.getBoundingClientRect().width || 1;
      h1.style.display = prevDisplay;
      const nextSize = Math.min((100 * availableWidth) / measuredWidth, window.innerHeight * 0.24);
      h1.style.setProperty("--fit", `${nextSize}px`);
    };

    fitTitle();
    window.addEventListener("resize", fitTitle);
    void document.fonts.ready.then(() => {
      if (!cancelled) fitTitle();
    });

    return () => {
      cancelled = true;
      window.removeEventListener("resize", fitTitle);
    };
  }, [titleRef, depKey]);
}
