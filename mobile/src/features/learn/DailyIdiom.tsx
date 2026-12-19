import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { dailyIdiom } from "../../../../lib/daily-idiom";
import { FONTS, PAPER_THEME, SPACING } from "@/theme/tokens";

export function DailyIdiom() {
  const [idiom, setIdiom] = useState(() => dailyIdiom(new Date()));
  const router = useRouter();
  useEffect(() => {
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") setIdiom(dailyIdiom(new Date()));
    });
    return () => listener.remove();
  }, []);

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>Idiom of the day</Text>
      <Text accessibilityLanguage="zh-CN" style={styles.hanzi}>{idiom.hanzi}</Text>
      <Text style={styles.body}>{idiom.pinyin}</Text>
      <Text style={styles.body}>Literally · {idiom.literal}</Text>
      <Text style={styles.body}>In use · {idiom.meaning}</Text>
      <Pressable accessibilityRole="link" style={({ pressed }) => [styles.link, pressed && styles.pressed]}
        onPress={() => router.push(`/learn/mini-courses/chinese-idioms?activity=${idiom.chapterId}`)}>
        <Text style={styles.linkText}>Read the story →</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: SPACING.lg, gap: SPACING.sm, borderWidth: 1, borderLeftWidth: 4, borderColor: PAPER_THEME.borderStrong, borderLeftColor: PAPER_THEME.vermilion[700], backgroundColor: PAPER_THEME.bg, borderRadius: 16 },
  heading: { fontFamily: FONTS.serif, fontSize: 26, color: PAPER_THEME.ink },
  hanzi: { fontSize: 28, fontWeight: "600", color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 15, color: PAPER_THEME.muted },
  link: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center" },
  pressed: { opacity: 0.72 },
  linkText: { fontFamily: FONTS.outfitBold, fontSize: 15, color: PAPER_THEME.vermilion[700] },
});
