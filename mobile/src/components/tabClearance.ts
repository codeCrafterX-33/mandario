import { createContext, useContext } from "react";

// The Exams screen is also mounted outside the tab navigator. Only reserve
// space where a floating tab bar is actually present.
export const TabClearance = createContext(0);

export function useTabScrollInsets() {
  const bottom = useContext(TabClearance);
  if (!bottom) return {};
  const inset = { top: 0, left: 0, right: 0, bottom };
  return { contentInset: inset, scrollIndicatorInsets: inset };
}
