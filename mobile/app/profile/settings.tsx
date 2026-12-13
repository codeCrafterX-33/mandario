import React, { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { API_BASE_URL } from "@/api/client";
import { useUser } from "@clerk/clerk-expo";
import { Redirect } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

// No token handoff. Only the documented hosted site can open its own Clerk
// account page. A local build must never send a test learner to a live login.
const hostedAccount = API_BASE_URL === "https://mandario.joincampusly.tech"
  ? API_BASE_URL + "/profile/settings" : null;

export default function SettingsScreen() {
  const { isConfigured, isLoaded, isSignedIn, userId } = useMandarioAuth();
  if (!isConfigured || !isLoaded) {
    return <View style={styles.root}>
      <StudioHeader eyebrow="ACCOUNT" title="Settings" />
      {isLoaded ? <Text style={styles.message}>Account settings are unavailable.</Text>
        : <ScreenSkeleton variant="profile" label="Loading account settings" style={styles.content} />}
    </View>;
  }
  if (!isSignedIn) return <Redirect href={{ pathname: "/sign-in", params: { returnTo: "/profile/settings" } }} />;
  return <SettingsForm key={userId} />;
}

function SettingsForm() {
  const { user } = useUser();
  const queryClient = useQueryClient();
  const [first, setFirst] = useState<string>();
  const [last, setLast] = useState<string>();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!user || saving) return;
    setSaving(true);
    setMessage("");
    try {
      await user.update({ firstName: (first ?? user.firstName ?? "").trim(), lastName: (last ?? user.lastName ?? "").trim() });
      await queryClient.invalidateQueries({ queryKey: ["mobile-bootstrap"] });
      setMessage("Saved your profile.");
    } catch {
      setMessage("Your profile couldn’t be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <StudioHeader eyebrow="ACCOUNT" title="Settings" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.label}>First name</Text>
        <TextInput accessibilityLabel="First name" value={first ?? user?.firstName ?? ""} onChangeText={setFirst} style={styles.input} maxLength={100} />
        <Text style={styles.label}>Last name</Text>
        <TextInput accessibilityLabel="Last name" value={last ?? user?.lastName ?? ""} onChangeText={setLast} style={styles.input} maxLength={100} />
        <Text style={styles.label}>Email</Text>
        <Text style={styles.body}>{user?.primaryEmailAddress?.emailAddress ?? "—"}</Text>
        <Pressable accessibilityRole="button" disabled={saving || !user} onPress={() => void save()} style={styles.button}>
          <Text style={styles.buttonText}>{saving ? "Saving…" : "Save profile"}</Text>
        </Pressable>
        {!!message && <Text accessibilityLiveRegion="polite" style={styles.body}>{message}</Text>}
        {hostedAccount && <View style={styles.security}>
          <Text style={styles.label}>Sign-in &amp; security</Text>
          <Text style={styles.body}>Manage email addresses, sign-in methods and account security on Mandario’s website. Sign in there with the same account if prompted.</Text>
          <Pressable accessibilityRole="link" style={styles.button} onPress={async () => {
            try { await Linking.openURL(hostedAccount); }
            catch { setMessage("Couldn’t open Mandario in your browser. Please try again."); }
          }}>
            <Text style={styles.buttonText}>Manage security in browser ↗</Text>
          </Pressable>
        </View>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: 12 },
  security: { marginTop: SPACING.lg, borderTopWidth: 1, borderTopColor: PAPER_THEME.border, paddingTop: SPACING.xl, gap: SPACING.md },
  message: { margin: SPACING.xl, color: PAPER_THEME.muted },
  label: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, color: PAPER_THEME.muted },
  input: { borderColor: PAPER_THEME.borderStrong, borderWidth: 1, borderRadius: RADII.md, padding: 12, color: PAPER_THEME.ink },
  button: { backgroundColor: PAPER_THEME.jade[600], borderRadius: RADII.pill, padding: 12, alignItems: "center" },
  buttonText: { color: "#fff", fontFamily: FONTS.outfitSemiBold },
});
