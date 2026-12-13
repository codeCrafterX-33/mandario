import { googleSignIn, waitingForSignIn } from "@/auth/googleSignIn";
import React, { useRef, useState } from "react";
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
import { useSignIn, useSSO } from "@clerk/clerk-expo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { nativeReturnPath } from "@/auth/nativeReturnPath";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default function SignInScreen() {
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
  const { signIn, setActive, isLoaded } = useSignIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const challenge = useRef<Awaited<ReturnType<typeof signIn.create>> | null>(null);
  const [verification, setVerification] = useState<"first" | "email_code" | "phone_code" | "totp" | "backup_code">();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async () => {
    if (!isLoaded) return setError(waitingForSignIn);
    if (!verification && (!email.trim() || !password)) return setError("Enter your email and password to sign in.");
    setSubmitting(true);
    setError(null);
    try {
      const attempt = !challenge.current || !verification
        ? await signIn.create({ strategy: "password", identifier: email.trim(), password })
        : verification === "first"
          ? await challenge.current.attemptFirstFactor({ strategy: "email_code", code: code.trim() })
          : await challenge.current.attemptSecondFactor({ strategy: verification, code: code.trim() });
      if (attempt.status === "complete") {
        await setActive({ session: attempt.createdSessionId });
      } else if (["needs_second_factor", "needs_client_trust"].includes(attempt.status ?? "")) {
        const factors = attempt.supportedSecondFactors ?? [];
        const factor = factors.find(item => item.strategy === "totp") ??
          factors.find(item => item.strategy === "phone_code") ??
          factors.find(item => item.strategy === "email_code") ??
          factors.find(item => item.strategy === "backup_code");
        if (!factor) {
          setError("Use the website to complete verification for this account.");
          return;
        }
        challenge.current = factor.strategy === "email_code"
          ? await attempt.prepareSecondFactor({ strategy: "email_code", emailAddressId: factor.emailAddressId })
          : factor.strategy === "phone_code"
            ? await attempt.prepareSecondFactor({ strategy: "phone_code", phoneNumberId: factor.phoneNumberId })
            : attempt;
        setCode("");
        setPassword("");
        setVerification(factor.strategy);
      } else {
        setError("Sign-in needs another step. Try signing in on the website.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not sign in. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const sendEmailCode = async () => {
    if (!isLoaded) return setError(waitingForSignIn);
    if (!email.trim()) return setError("Enter your email address first.");
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      challenge.current = await signIn.create({ strategy: "email_code", identifier: email.trim() });
      setPassword("");
      setVerification("first");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t send a code. Try again.");
    } finally {
      setSubmitting(false);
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
        <Text style={styles.title}>{verification ? "Verify sign-in" : "Sign in"}</Text>

        <View style={styles.form}>
          {verification ? (
            <TextInput style={styles.input} placeholder={verification === "totp" ? "Authenticator code" : verification === "backup_code" ? "Backup code" : verification === "phone_code" ? "Text message code" : "Email verification code"} keyboardType={verification === "backup_code" ? "default" : "number-pad"}
              textContentType="oneTimeCode" value={code} onChangeText={setCode} />
          ) : <>
            <Pressable
              style={styles.googleBtn}
              accessibilityRole="button"
              disabled={startingGoogle}
              onPress={() => void continueWithGoogle()}
            >
              <Text style={styles.googleText}>{startingGoogle ? "Connecting…" : "Continue with Google"}</Text>
            </Pressable>
            <TextInput
              style={styles.input}
              placeholder="Email or username"
              placeholderTextColor={PAPER_THEME.subtle}
              autoCapitalize="none"
                autoCorrect={false}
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
          </>}
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={styles.primaryBtn}
            accessibilityRole="button"
            onPress={handleSignIn}
            disabled={submitting}
          >
            <Text style={styles.primaryBtnText}>
              {submitting ? "Signing in…" : verification ? "Verify & sign in" : "Sign in"}
            </Text>
          </Pressable>

          {!verification && <Pressable accessibilityRole="button" disabled={submitting} onPress={sendEmailCode}>
            <Text style={styles.link}>Email me a sign-in code</Text>
          </Pressable>}

          <Pressable onPress={() => router.replace({ pathname: "/(auth)/sign-up", params: { returnTo: destination } })}>
            <Text style={styles.link}>Need an account? Create one</Text>
          </Pressable>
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
