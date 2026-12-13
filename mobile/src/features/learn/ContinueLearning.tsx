import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { FONTS } from "@/theme/tokens";
import type { StudyScope } from "./courseRoutes";
import type { useCourseLibrary } from "./useCourseLibrary";

type Props = {
  study: ReturnType<typeof useCourseLibrary>["study"];
  track?: StudyScope;
  shelfLoading?: boolean;
};

export function ContinueLearning({ study, track, shelfLoading }: Props) {
  const router = useRouter();
  const dark = track === "hsk";
  const { action, destination } = study;
  const color = dark ? "#f6efe0" : "#28261f";
  const accent = dark ? "#dfc18e" : "#175a67";
  return (
    <View style={[s.panel, dark && s.dark]}>
      <Text style={[s.label, { color: accent }]} accessibilityRole="header">Continue Learning</Text>
      {action && destination ? (
        <>
          <Text style={[s.title, { color }]}>{action.title}</Text>
          <Text style={[s.detail, { color }]}>{action.detail}</Text>
        </>
      ) : study.isError ? (
        <Pressable accessibilityRole="button" disabled={study.isFetching} style={s.link}
          onPress={() => void study.refetch()}>
          <Text style={{ color }}>Couldn’t load your progress. Try again</Text>
        </Pressable>
      ) : study.isLoading ? (
        <ScreenSkeleton label="Loading your progress" variant="summary" tone={dark ? "dark" : "paper"}
          decorative={shelfLoading} style={s.summary} />
      ) : (
        <Text style={[s.detail, { color }]}>Choose a course below.</Text>
      )}
      <Pressable accessibilityRole="button" style={s.link}
        onPress={() => router.push(track ? { pathname: "/learn/quick-review", params: { track } } : "/learn/quick-review")}>
        <Text style={[s.review, { color: accent }]}>Five-minute review</Text>
      </Pressable>
      {action && destination && (
        <Pressable accessibilityRole="button" style={[s.cta, dark && s.darkCta]} onPress={() => router.push(destination)}>
          <Text style={s.ctaText}>{action.action} →</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: "#fffaf0", borderColor: "#c9b99d", borderWidth: 1, borderRadius: 16, padding: 18 },
  dark: { backgroundColor: "#211b14", borderColor: "#635338", margin: 16 },
  label: { fontFamily: FONTS.outfitBold, fontSize: 11, letterSpacing: 0.88, textTransform: "uppercase", marginVertical: 5 },
  title: { fontFamily: "Georgia", fontSize: 24, lineHeight: 29, marginVertical: 7 },
  summary: { marginVertical: 9 },
  detail: { fontFamily: FONTS.outfit, fontSize: 13, lineHeight: 20, marginVertical: 5 },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  review: { fontFamily: FONTS.outfit, fontSize: 14, textDecorationLine: "underline" },
  cta: { minHeight: 44, alignItems: "center", justifyContent: "center", backgroundColor: "#175a67", borderRadius: 999, padding: 12, marginTop: 20 },
  darkCta: { backgroundColor: "#bd4938" },
  ctaText: { color: "#fffaf0", fontFamily: FONTS.outfitSemiBold, fontSize: 14, textAlign: "center" },
});
