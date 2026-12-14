import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { LaoshiMascot } from "@/components/LaoshiMascot";
import { FONTS, HEADER_TARGET, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export function StudyWelcome({
  children,
  title,
  invitation,
  returnTo,
}: {
  children: React.ReactNode;
  title: string;
  invitation: string;
  returnTo: "/profile/goal" | "/learn/dashboard";
}) {
  const { isLoaded, isConfigured } = useMandarioAuth();
  const checking = isLoaded === false;
  const router = useRouter();
  const { width, height, fontScale = 1 } = useWindowDimensions();
  const compact = height < 700 || width / fontScale < 320;
  const canSignIn = !checking && isConfigured;
  const message = checking
    ? "Checking your account…"
    : !isConfigured
      ? "Sign-in is unavailable in this preview."
      : invitation;

  return (
    // Re-measure the header and greeting when Dynamic Type changes while the screen is open.
    <View key={fontScale} style={styles.root}>
      <StatusBar style="dark" />
      <Image
        source={require("../../assets/learn-study-painting.webp")}
        accessible={false}
        style={[styles.backdrop, compact ? styles.quietPrint : styles.studyPrint]}
        contentFit="cover"
        contentPosition={{ left: "12%" }}
      />
      {children}
      <ScrollView contentContainerStyle={styles.welcome} showsVerticalScrollIndicator={false}>
        <View style={styles.invitation}>
          <View accessible accessibilityLabel="Logan Laoshi: 你好！ Hello!" style={styles.greeting}>
            <LaoshiMascot mood="tip" size={HEADER_TARGET * (compact ? 3 : 4)} />
            <View style={styles.bubble}>
              <View style={styles.tail} />
              <Text style={styles.hanzi} maxFontSizeMultiplier={1.4}>
                你好！
              </Text>
              <Text style={styles.pinyin} maxFontSizeMultiplier={1.4}>
                Nǐ hǎo!
              </Text>
            </View>
          </View>
          <Text accessibilityRole="header" style={[styles.welcomeTitle, compact && styles.compactTitle]}>
            {title}
          </Text>
          <Text accessibilityLiveRegion="polite" style={styles.inviteText}>
            {message}
          </Text>
          {canSignIn && (
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.signInBtn, pressed && styles.pressedCta]}
              onPress={() => router.push({ pathname: "/(auth)/sign-in", params: { returnTo } })}
            >
              <Text style={styles.signInText}>Sign in to Mandario</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  backdrop: { ...StyleSheet.absoluteFillObject },
  pressedCta: { opacity: 0.78 },
  studyPrint: { opacity: 0.48 },
  quietPrint: { opacity: 0.28 },
  welcome: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: SPACING.xxl,
    paddingTop: SPACING.xxl,
    paddingBottom: HEADER_TARGET * 2,
  },
  invitation: { width: "100%", maxWidth: 420, alignItems: "center", gap: SPACING.md },
  greeting: { flexDirection: "row", justifyContent: "center", alignItems: "flex-start" },
  bubble: {
    flexShrink: 1,
    alignItems: "center",
    marginLeft: -SPACING.xl,
    marginTop: SPACING.sm,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADII.lg,
    backgroundColor: PAPER_THEME.cardSolid,
    gap: SPACING.xs,
  },
  tail: {
    position: "absolute",
    left: -SPACING.sm,
    bottom: SPACING.xl,
    width: SPACING.lg,
    height: SPACING.lg,
    transform: [{ rotate: "45deg" }],
    backgroundColor: PAPER_THEME.cardSolid,
  },
  hanzi: { fontSize: 28, fontWeight: "600", color: PAPER_THEME.ink, marginRight: -SPACING.md },
  pinyin: { fontFamily: FONTS.outfitMedium, fontSize: 16, color: PAPER_THEME.jade[700] },
  welcomeTitle: { textAlign: "center", fontFamily: FONTS.serif, fontSize: 48, color: PAPER_THEME.ink },
  compactTitle: { fontSize: 36 },
  inviteText: {
    textAlign: "center",
    fontFamily: FONTS.outfit,
    fontSize: 17,
    lineHeight: 25,
    color: PAPER_THEME.ink,
    paddingHorizontal: SPACING.sm,
  },
  signInBtn: {
    alignSelf: "stretch",
    minHeight: HEADER_TARGET,
    marginTop: SPACING.lg,
    backgroundColor: PAPER_THEME.vermilion[500],
    borderRadius: RADII.pill,
    padding: SPACING.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  signInText: {
    fontFamily: FONTS.outfitSemiBold,
    fontSize: 16,
    color: PAPER_THEME.cardSolid,
    textAlign: "center",
  },
});
