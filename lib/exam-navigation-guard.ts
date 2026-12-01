type NavigationEvent = Event & {
  navigationType: string;
  canIntercept: boolean;
  destination: { key: string };
};
type NavigationApi = EventTarget & { traverseTo(key: string): unknown };

// Chromium's Navigation API lets us cancel traversal before Next.js unmounts
// the exam. Other browsers use a same-URL history entry as a back barrier.
export function guardExamBack(
  win: Window,
  isActive: () => boolean,
  requestLeave: (leave: () => void) => void,
) {
  const navigation = (win as Window & { navigation?: NavigationApi }).navigation;
  let bypass = false;
  if (navigation) {
    const onNavigate = (event: Event) => {
      const next = event as NavigationEvent;
      if (bypass || !isActive() || next.navigationType !== "traverse" || !next.cancelable || !next.canIntercept) return;
      next.preventDefault();
      requestLeave(() => {
        bypass = true;
        navigation.traverseTo(next.destination.key);
      });
    };
    navigation.addEventListener("navigate", onNavigate);
    return () => navigation.removeEventListener("navigate", onNavigate);
  }

  const marker = "__mandarioExamBackGuard";
  const state = win.history.state;
  if (!state?.[marker]) win.history.pushState({ ...state, [marker]: true }, "", win.location.href);
  let restoring = false;
  const onPop = (event: PopStateEvent) => {
    if (bypass || !isActive()) return;
    event.stopImmediatePropagation();
    if (restoring) {
      restoring = false;
      requestLeave(() => { bypass = true; win.history.go(-2); });
      return;
    }
    restoring = true;
    win.history.forward();
  };
  win.addEventListener("popstate", onPop, true);
  return () => win.removeEventListener("popstate", onPop, true);
}
