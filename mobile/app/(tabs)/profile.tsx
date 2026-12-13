import { FixedStudyHeader } from "@/components/FixedStudyHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileBootstrapResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default function ProfileScreen() {
  const router = useRouter();
  const { isConfigured, isLoaded, isSignedIn, userId, firstName, email, getToken, signOut } = useMandarioAuth();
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
      <View testID="profile-background" style={styles.backdrop} pointerEvents="none"
        accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Image source={{ uri: assetUrl("/images/mandario/profile-ink-landscape.webp") }}
          style={[styles.backdrop, signedIn && styles.accountBackdrop]} contentFit="cover" />
        {!signedIn && <View style={styles.parchmentWash} pointerEvents="none" />}
      </View>
      <FixedStudyHeader topPadding={SPACING.xl}>
        <Text accessibilityRole="header" style={styles.title}>Profile</Text>
      </FixedStudyHeader>
      <ScrollView contentContainerStyle={[styles.content, isLoaded !== false && !signedIn && styles.welcomeContent]}>
        {isLoaded === false ? (
          <ScreenSkeleton variant="profile" label="Checking your account" />
        ) : signedIn ? (
          <>
            <View style={styles.identity}>
              <Text style={styles.kicker}>MANDARIO ACCOUNT</Text>
              <Text style={styles.name}>{firstName || "Your account"}</Text>
              {email && <Text selectable style={styles.body}>{email}</Text>}
              <View style={styles.access}>
                <Text style={styles.kicker}>Learning access</Text>
                {access.isLoading ? <ScreenSkeleton variant="line" label="Checking learning access" />
                  : access.isError || typeof access.data !== "boolean" ? (
                    <Pressable accessibilityRole="button" onPress={() => void access.refetch()}>
                      <Text accessibilityLiveRegion="polite" style={styles.link}>Couldn’t verify access. Try again</Text>
                    </Pressable>
                  ) : <Text style={styles.body}>{access.data ? "Active" : "Not active"}</Text>}
              </View>
              <Pressable accessibilityRole="link" style={styles.row} onPress={() => router.push("/profile/settings")}>
                <Text style={styles.link}>Account settings →</Text>
              </Pressable>
            </View>
            <Pressable accessibilityRole="link" style={styles.shortcut}
              onPress={() => router.push("/learn/dashboard")}>
              <Text style={styles.kicker}>LEARN</Text>
              <Text style={styles.name}>Learning Dashboard →</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: leaving, busy: leaving }}
              disabled={leaving} onPress={leave} style={styles.row}>
              <Text style={styles.signOut}>{leaving ? "Signing out…" : "Sign out"}</Text>
            </Pressable>
            {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.signOut}>{error}</Text>}
          </>
        ) : (
          <View style={[styles.identity, styles.welcomeCard]}>
            <Text accessible={false} importantForAccessibility="no" allowFontScaling={false} style={styles.seal}>汉</Text>
            {isConfigured ? (
              <>
                <Text accessibilityRole="header" style={[styles.name, styles.center]}>Save your progress</Text>
                <Text style={[styles.body, styles.center]}>
                  Sign in to start learning and keep your lessons, goals, and notes in sync across devices.
                </Text>
                <Pressable accessibilityRole="button" style={styles.primary}
                  onPress={() => router.push({ pathname: "/(auth)/sign-in", params: { returnTo: "/profile" } })}>
                  <Text style={styles.primaryText}>Sign in</Text>
                </Pressable>
              </>
            ) : (
              <Text style={[styles.body, styles.center]}>Sign-in is unavailable in this preview.</Text>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  backdrop: { ...StyleSheet.absoluteFillObject },
  accountBackdrop: { opacity: 0.14 },
  parchmentWash: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(250, 247, 242, 0.20)" },
  content: { padding: SPACING.xl, gap: SPACING.xl, paddingBottom: SPACING.xxxl },
  title: { fontFamily: FONTS.serif, fontSize: 42, color: PAPER_THEME.ink },
  identity: {
    backgroundColor: PAPER_THEME.cardSolid, borderWidth: 1, borderColor: PAPER_THEME.border,
    borderRadius: RADII.lg, padding: SPACING.xl, gap: SPACING.md,
  },
  welcomeContent: { flexGrow: 1, justifyContent: "center" },
  welcomeCard: { alignSelf: "center", width: "100%", maxWidth: 460, padding: SPACING.xxl, paddingTop: SPACING.xxxl },
  center: { textAlign: "center" },
  seal: {
    alignSelf: "center", fontSize: 26, color: PAPER_THEME.vermilion[600], padding: SPACING.xs,
    borderWidth: 1.5, borderColor: PAPER_THEME.vermilion[600], transform: [{ rotate: "-7deg" }],
    marginBottom: SPACING.sm,
  },
  kicker: { fontFamily: FONTS.monoBold, fontSize: 11, letterSpacing: 1.4, color: PAPER_THEME.vermilion[600] },
  name: { fontFamily: FONTS.serif, fontSize: 30, color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 16, lineHeight: 23, color: PAPER_THEME.muted },
  access: { gap: SPACING.xs, marginTop: SPACING.sm, paddingTop: SPACING.lg, borderTopWidth: 1, borderColor: PAPER_THEME.border },
  row: { minHeight: 44, justifyContent: "center" },
  link: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.jade[700] },
  shortcut: {
    backgroundColor: PAPER_THEME.jade[50], padding: SPACING.xl, borderWidth: 1,
    borderColor: PAPER_THEME.jade[200], borderRadius: RADII.lg, gap: SPACING.sm,
  },
  primary: { backgroundColor: PAPER_THEME.vermilion[600], borderRadius: RADII.pill, padding: SPACING.lg, alignItems: "center", marginTop: SPACING.sm },
  primaryText: { color: "#fff", fontFamily: FONTS.outfitSemiBold, fontSize: 16 },
  signOut: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.vermilion[700], textAlign: "center" },
});
