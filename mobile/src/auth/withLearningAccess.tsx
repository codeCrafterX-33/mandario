import React, { type ComponentType } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { PAPER_THEME, SPACING } from "@/theme/tokens";
import { Redirect, useLocalSearchParams, usePathname } from "expo-router";
import { nativeLearningReturnPath } from "./nativeReturnPath";
import { drillHref, drillWorksheetHref, parseDrill } from "../../../lib/character-drill";
import { useMandarioAuth } from "./AuthProvider";
import { strokeGifHref, strokeGifPath, worksheetHref, worksheetPath, worksheetSize } from "../../../lib/worksheet-input";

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
    const params = useLocalSearchParams<{
      attemptId?: string; activity?: string; fromLesson?: string; returnActivity?: string; lesson?: string; drill?: string;
      characters?: string; size?: string; pinyin?: string; art?: string;
    }>();
    const drill = pathname === "/learn/characters" ? parseDrill(params) : null;
    const lessonWorksheet = pathname === worksheetPath ? parseDrill(params) : null;
    const paper = worksheetSize(params.size);
    const art = params.art === "1";
    const returnTo = pathname === strokeGifPath ? strokeGifHref(params.characters) : lessonWorksheet
      ? drillWorksheetHref(lessonWorksheet, lessonWorksheet.mode) + (paper === "letter" ? "&size=letter" : "") +
        (art ? "&art=1" : "") + (params.pinyin === "0" ? "&pinyin=0" : "")
      : pathname === worksheetPath
      ? worksheetHref({characters:params.characters,size:paper,pinyin:params.pinyin==="1",art})
      : drill ? drillHref(drill) : nativeLearningReturnPath(pathname, params);
    if (!isLoaded) return <AccountCheck />;
    if (!isConfigured) {
      return <Screen key="preview" />;
    }
    if (!userId) return <Redirect href={{ pathname: "/(auth)/sign-in", params: { returnTo } }} />;
    return <Screen key={userId} />;
  };
}
