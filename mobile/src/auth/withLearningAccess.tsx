import React, { type ComponentType } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { PAPER_THEME, SPACING } from "@/theme/tokens";
import { Redirect, useLocalSearchParams, usePathname } from "expo-router";
import { nativeLearningReturnPath } from "./nativeReturnPath";
import { useMandarioAuth } from "./AuthProvider";

function AccountCheck() {
  const insets = useSafeAreaInsets();
  return (
    <ScreenSkeleton variant="list" count={3} label="Checking your account"
      style={{ flex: 1, backgroundColor: PAPER_THEME.bg, padding: SPACING.xl, paddingTop: insets.top + SPACING.xl }} />
  );
}

export function withLearningAccess(Screen: ComponentType) {
  return function LearningScreen() {
    const { isLoaded, isConfigured, userId } = useMandarioAuth();
    const pathname = usePathname();
    const params = useLocalSearchParams<{ attemptId?: string; activity?: string; fromLesson?: string; returnActivity?: string }>();
    const returnTo = nativeLearningReturnPath(pathname, params);
    if (!isLoaded) return <AccountCheck />;
    if (!isConfigured) {
      return <Screen key="preview" />;
    }
    if (!userId) return <Redirect href={{ pathname: "/(auth)/sign-in", params: { returnTo } }} />;
    return <Screen key={userId} />;
  };
}
