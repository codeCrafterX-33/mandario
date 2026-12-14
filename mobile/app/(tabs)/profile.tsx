import { ProfileAvatar } from "@/components/ProfileAvatar";
import { FixedStudyHeader } from "@/components/FixedStudyHeader";
import { useTabScrollInsets } from "@/components/tabClearance";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowRight, ChevronRight } from "lucide-react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileBootstrapResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

const landscape = "/images/mandario/profile-ink-landscape.webp";

// Reserve the quiet bank of the print for the learner's portrait or, before
// sign-in, a Mandarin greeting. A centered crop would lose the pavilion.
function FolioPortrait({ avatarUrl, compact, welcome = false }: { avatarUrl?: string; compact: boolean; welcome?: boolean }) {
  return (
    <View style={[styles.portrait, welcome && styles.welcomePortrait, compact && styles.compactPortrait]}>
      <View testID={welcome ? "profile-background" : undefined}
        style={styles.backdrop} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Image testID="profile-folio-landscape" source={{ uri: assetUrl(landscape) }} style={styles.backdrop}
          contentFit="cover" contentPosition="right" />
        {welcome && <View style={styles.parchmentWash} pointerEvents="none" />}
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="folioPaper" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={PAPER_THEME.bg} />
              <Stop offset="22%" stopColor={PAPER_THEME.bg} stopOpacity={0} />
              <Stop offset="72%" stopColor={PAPER_THEME.bg} stopOpacity={0} />
              <Stop offset="100%" stopColor={PAPER_THEME.bg} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#folioPaper)" />
        </Svg>
      </View>
      {welcome ? (
        <View style={styles.greetingSeal}>
          <Text accessibilityLanguage="zh-Hans" accessibilityLabel="你好" maxFontSizeMultiplier={1.5}
            style={[styles.greeting, compact && styles.compactGreeting]}>{"你\n好"}</Text>
        </View>
      ) : (
        <View style={styles.photoMount}>
          <ProfileAvatar avatarUrl={avatarUrl} size={compact ? 80 : 96} />
        </View>
      )}
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const tabInsets = useTabScrollInsets();
  const { width, height, fontScale = 1 } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = width < 360 || height < 700 || fontScale >= 1.5;
  const { isConfigured, isLoaded, isSignedIn, userId, fullName, firstName, email, avatarUrl, getToken, signOut } = useMandarioAuth();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  const signedIn = isLoaded !== false && isSignedIn && Boolean(userId);
  // Reuse the account-scoped bootstrap cache. A guest preview also reports
  // accessGranted, so it cannot be used as proof of signed-in access.
  const access = useQuery({
    queryKey: ["mobile-bootstrap"],
    enabled: signedIn,
    queryFn: async () => apiFetch<MobileBootstrapResponse>("/api/mobile/bootstrap", { token: await getToken() }),
    select: data => data?.authenticated && !data.previewMode && data.user?.id === userId
      ? data.accessGranted : undefined,
  });

  const leave = async () => {
    if (leaving) return;
    setLeaving(true);
    setError("");
    try {
      await signOut();
    } catch {
      setError("Couldn’t sign out. Check your connection and try again.");
    } finally {
      setLeaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      {isLoaded === false && (
        <View testID="profile-background" style={styles.backdrop} pointerEvents="none"
          accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Image source={{ uri: assetUrl(landscape) }} style={styles.backdrop} contentFit="cover" />
          <View style={styles.parchmentWash} pointerEvents="none" />
        </View>
      )}
      <FixedStudyHeader title="Profile" titleSize={42} topPadding={SPACING.xl}
        painting={isLoaded === false ? undefined : "paper"} />
      <ScrollView {...tabInsets} contentContainerStyle={isLoaded === false
        ? styles.content
        : [styles.folio, { paddingLeft: insets.left, paddingRight: insets.right }]}>
        {isLoaded === false ? (
          <ScreenSkeleton variant="profile" label="Checking your account" />
        ) : signedIn ? (
          <View testID="profile-account-panel" style={styles.accountPanel}>
            <FolioPortrait avatarUrl={avatarUrl} compact={compact} />
            <View style={styles.page}>
              <Text accessibilityRole="header" style={[styles.name, !compact && styles.fullName]}>
                {fullName?.trim() || firstName?.trim() || "Your account"}
              </Text>
              {!!email && <Text selectable style={styles.email}>{email}</Text>}
              <View style={styles.access}>
                <Text style={styles.accessLabel}>Learning access</Text>
                {access.isLoading ? <ScreenSkeleton variant="line" style={styles.accessLoading} label="Checking learning access" />
                  : access.isError || typeof access.data !== "boolean" ? (
                    <Pressable accessibilityRole="button" onPress={() => void access.refetch()}
                      style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
                      <Text accessibilityLiveRegion="polite" style={styles.link}>Couldn’t verify access. Try again</Text>
                    </Pressable>
                  ) : access.data ? (
                    <View testID="profile-access-stamp" style={styles.stamp}>
                      <Text selectable style={styles.stampText}>Active</Text>
                    </View>
                  ) : <Text selectable style={styles.accessValue}>Not active</Text>}
              </View>
              <Pressable accessibilityRole="link" accessibilityLabel="Learning Dashboard"
                style={({ pressed }) => [styles.action, styles.route, styles.dashboard, pressed && styles.pressed]}
                onPress={() => router.push("/learn/dashboard")}>
                <Text style={[styles.dashboardLabel, styles.flexText]}>Learning Dashboard</Text>
                <View accessible={false} style={styles.dashboardArrow}>
                  <ArrowRight size={SPACING.xxl} color={PAPER_THEME.bg} />
                </View>
              </Pressable>
              <Pressable accessibilityRole="link" accessibilityLabel="Account settings"
                style={({ pressed }) => [styles.action, styles.route, styles.settings, pressed && styles.pressed]}
                onPress={() => router.push("/profile/settings")}>
                <Text style={[styles.settingsLabel, styles.flexText]}>Account settings</Text>
                <ChevronRight accessible={false} size={SPACING.xl} color={PAPER_THEME.ink} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ disabled: leaving, busy: leaving }}
                disabled={leaving} onPress={leave}
                style={({ pressed }) => [styles.action, styles.leave, (pressed || leaving) && styles.pressed]}>
                <Text style={styles.signOut}>{leaving ? "Signing out…" : "Sign out"}</Text>
              </Pressable>
              {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.signOut}>{error}</Text>}
            </View>
          </View>
        ) : (
          <View testID="profile-welcome-folio" style={styles.accountPanel}>
            <FolioPortrait welcome compact={compact} />
            <View style={[styles.page, styles.invitation]}>
              {isConfigured ? (
                <>
                  <Text accessibilityRole="header" style={[styles.name, !compact && styles.welcomeTitle]}>Save your progress</Text>
                  <Text style={styles.body}>
                    Keep your Mandarin lessons, goals, and notes in sync across devices.
                  </Text>
                  <Pressable testID="profile-sign-in" accessibilityRole="button" accessibilityLabel="Sign in"
                    style={({ pressed }) => [styles.action, styles.route, styles.dashboard, styles.signIn, pressed && styles.pressed]}
                    onPress={() => router.push({ pathname: "/(auth)/sign-in", params: { returnTo: "/profile" } })}>
                    <Text style={[styles.dashboardLabel, styles.flexText]}>Sign in</Text>
                    <View accessible={false} style={styles.dashboardArrow}>
                      <ArrowRight size={SPACING.xxl} color={PAPER_THEME.bg} />
                    </View>
                  </Pressable>
                </>
              ) : (
                <Text style={styles.body}>Sign-in is unavailable in this preview.</Text>
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  backdrop: { ...StyleSheet.absoluteFillObject },
  parchmentWash: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(250, 247, 242, 0.20)" },
  content: { padding: SPACING.xl, gap: SPACING.xl, paddingBottom: SPACING.xxxl },
  welcomePortrait: { aspectRatio: 1.25, maxHeight: 340 },
  greetingSeal: {
    backgroundColor: PAPER_THEME.vermilion[600], paddingHorizontal: SPACING.sm, paddingVertical: SPACING.md,
    marginLeft: SPACING.xs, marginBottom: SPACING.md, transform: [{ rotate: "-3deg" }],
  },
  greeting: { fontSize: 32, color: PAPER_THEME.bg, textAlign: "center" },
  compactGreeting: { fontSize: 24 },
  invitation: { gap: SPACING.md },
  welcomeTitle: { fontSize: 48 },
  signIn: { marginTop: SPACING.xl },
  folio: { paddingBottom: SPACING.xxxl },
  accountPanel: { alignSelf: "center", width: "100%", maxWidth: 600 },
  portrait: {
    width: "100%", aspectRatio: 1.65, maxHeight: 260, alignItems: "flex-start",
    justifyContent: "flex-end", paddingLeft: SPACING.xl, paddingBottom: SPACING.md,
  },
  compactPortrait: { aspectRatio: 2, maxHeight: 164 },
  photoMount: { padding: SPACING.xs, borderRadius: RADII.pill, backgroundColor: PAPER_THEME.bg },
  page: { paddingHorizontal: SPACING.xxl },
  flexText: { flex: 1, minWidth: 0 },
  name: { fontFamily: FONTS.serif, fontSize: 30, color: PAPER_THEME.ink },
  fullName: { fontSize: 40 },
  body: { fontFamily: FONTS.outfit, fontSize: 16, lineHeight: 23, color: PAPER_THEME.muted },
  email: { marginTop: SPACING.xs, fontFamily: FONTS.outfit, fontSize: 16, color: PAPER_THEME.muted },
  access: {
    flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between",
    gap: SPACING.sm, marginTop: SPACING.xxl, paddingVertical: SPACING.lg,
    borderTopWidth: 1, borderColor: PAPER_THEME.borderStrong,
  },
  accessLoading: { width: "42%" },
  accessLabel: { fontFamily: FONTS.outfitMedium, fontSize: 16, color: PAPER_THEME.ink },
  accessValue: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.muted },
  stamp: {
    borderWidth: 1.5, borderColor: PAPER_THEME.vermilion[600], paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.md, transform: [{ rotate: "-3deg" }],
  },
  stampText: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.vermilion[700] },
  action: { minHeight: 48, justifyContent: "center", paddingVertical: SPACING.md, maxWidth: "100%" },
  pressed: { opacity: 0.72 },
  link: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.jade[700] },
  route: { flexDirection: "row", alignItems: "center", gap: SPACING.md },
  dashboard: {
    paddingVertical: SPACING.xl, borderTopWidth: 1, borderBottomWidth: 1, borderColor: PAPER_THEME.borderStrong,
  },
  dashboardLabel: { fontFamily: FONTS.outfitSemiBold, fontSize: 20, color: PAPER_THEME.jade[700] },
  dashboardArrow: {
    alignItems: "center", justifyContent: "center", width: 40, height: 40,
    backgroundColor: PAPER_THEME.jade[700], borderRadius: RADII.pill,
  },
  settings: {
    paddingVertical: SPACING.xl, paddingRight: SPACING.sm, borderBottomWidth: 1, borderColor: PAPER_THEME.border,
  },
  settingsLabel: { fontFamily: FONTS.outfitMedium, fontSize: 17, color: PAPER_THEME.ink },
  leave: { alignSelf: "flex-start", marginTop: SPACING.md },
  signOut: { fontFamily: FONTS.outfitMedium, fontSize: 16, color: PAPER_THEME.vermilion[700] },
});
