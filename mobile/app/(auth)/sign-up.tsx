import { googleSignIn, waitingForSignIn } from "@/auth/googleSignIn";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useSignUp, useSSO } from "@clerk/clerk-expo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { nativeReturnPath } from "@/auth/nativeReturnPath";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default function SignUpScreen() {
  const { isConfigured } = useMandarioAuth();
  return isConfigured ? <ClerkForm /> : <Redirect href="/(tabs)/profile" />;
}

function ClerkForm() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const destination = nativeReturnPath(returnTo);
  const { isSignedIn } = useMandarioAuth();
  const { startSSOFlow } = useSSO();
  const [startingGoogle, setStartingGoogle] = useState(false);
  const { signUp, setActive, isLoaded } = useSignUp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignUp = async () => {
    if (!isLoaded) return setError(waitingForSignIn);
    setError(null);
    try {
      await signUp.create({ emailAddress: email.trim(), password });
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setPendingVerification(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create account.",
      );
    }
  };

  const handleVerify = async () => {
    if (!isLoaded) return setError(waitingForSignIn);
    setError(null);
    try {
      const result = await signUp.attemptEmailAddressVerification({ code });
      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Invalid verification code.",
      );
    }
  };

  const continueWithGoogle = async () => {
    if (!isLoaded) return setError(waitingForSignIn);
    if (startingGoogle) return;
    setStartingGoogle(true);
    setError(null);
    try {
      setError(await googleSignIn(startSSOFlow));
    } finally {
      setStartingGoogle(false);
    }
  };

  if (isSignedIn) return <Redirect href={destination ?? "/(tabs)"} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView style={styles.root} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + SPACING.xxl }]}>
        <Text style={styles.kicker}>MANDARIO ACCOUNT</Text>
        <Text style={styles.title}>
          {pendingVerification ? "Verify email" : "Create account"}
        </Text>

        <View style={styles.form}>
          {!pendingVerification && <Pressable
            style={styles.googleBtn}
            accessibilityRole="button"
            disabled={startingGoogle}
            onPress={() => void continueWithGoogle()}
          >
            <Text style={styles.googleText}>{startingGoogle ? "Connecting…" : "Continue with Google"}</Text>
          </Pressable>}
          {pendingVerification ? (
            <>
              <TextInput
                style={styles.input}
                placeholder="6-digit verification code"
                placeholderTextColor={PAPER_THEME.subtle}
                keyboardType="number-pad"
                value={code}
                onChangeText={setCode}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={handleVerify}>
                <Text style={styles.primaryBtnText}>Verify & continue</Text>
              </Pressable>
            </>
          ) : (
            <>
              <TextInput
                style={styles.input}
                placeholder="Email address"
                placeholderTextColor={PAPER_THEME.subtle}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={PAPER_THEME.subtle}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={handleSignUp}>
                <Text style={styles.primaryBtnText}>Continue</Text>
              </Pressable>
              <Pressable onPress={() => router.replace({ pathname: "/(auth)/sign-in", params: { returnTo: destination } })}>
                <Text style={styles.link}>Already have an account? Sign in</Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PAPER_THEME.bg,
  },
  content: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xl,
    gap: SPACING.md,
  },
  kicker: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 1.6,
    color: PAPER_THEME.vermilion[600],
  },
  title: {
    fontFamily: FONTS.serif,
    fontSize: 38,
    color: PAPER_THEME.ink,
    marginBottom: SPACING.md,
  },
  form: {
    gap: SPACING.md,
  },
  input: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
    fontFamily: FONTS.outfit,
    fontSize: 15,
    color: PAPER_THEME.ink,
  },
  error: {
    fontFamily: FONTS.outfit,
    fontSize: 13,
    color: PAPER_THEME.vermilion[600],
  },
  googleBtn: {
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    alignItems: "center",
    borderRadius: RADII.pill,
  },
  googleText: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.ink },
  primaryBtn: {
    backgroundColor: PAPER_THEME.vermilion[500],
    borderRadius: RADII.pill,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: SPACING.sm,
  },
  primaryBtnText: {
    fontFamily: FONTS.outfitSemiBold,
    fontSize: 15,
    color: "#ffffff",
  },
  link: {
    fontFamily: FONTS.outfitMedium,
    fontSize: 14,
    color: PAPER_THEME.vermilion[600],
    textAlign: "center",
    marginTop: SPACING.sm,
  },
});
