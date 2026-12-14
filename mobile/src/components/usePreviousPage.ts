import { useLayoutEffect } from "react";
import { getFocusedRouteNameFromRoute, useNavigationState, useRoute } from "@react-navigation/native";
import { useRouter } from "expo-router";

// Each mounted screen owns its display title, including dynamic lesson and exam names.
const titles = new Map<string, string>();
const tabs: Record<string, string> = {
  index: "Home",
  learn: "Learn Chinese",
  exams: "HSK Exams",
  vocabulary: "Vocabulary",
  profile: "Profile",
};

export function usePreviousPage(title: string) {
  const router = useRouter();
  const { key } = useRoute();
  useLayoutEffect(() => {
    titles.set(key, title);
    return () => {
      titles.delete(key);
    };
  }, [key, title]);
  const previous = useNavigationState((state) => state.routes[state.routes.findIndex((r) => r.key === key) - 1]);
  const label =
    previous?.name === "(tabs)"
      ? tabs[getFocusedRouteNameFromRoute(previous) ?? "index"]
      : previous && titles.get(previous.key);
  return {
    routeName: previous?.name,
    routeSlug: previous?.params && "slug" in previous.params ? previous.params.slug : undefined,
    label: label ?? "Home",
    goBack: () => (previous && router.canGoBack() ? router.back() : router.replace("/(tabs)")),
  };
}
