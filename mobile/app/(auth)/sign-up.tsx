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
  useWindowDimensions,
} from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useSignUp, useSSO } from "@clerk/clerk-expo";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Eye, EyeOff, LockKeyhole, UserRound, X } from "lucide-react-native";
import { GoogleMark, SignInLandscape } from "@/auth/SignInArt";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { nativeReturnPath } from "@/auth/nativeReturnPath";
import { usePreviousPage } from "@/components/usePreviousPage";
import { FONTS, HEADER_TARGET, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default function SignUpScreen() {
  const { isConfigured } = useMandarioAuth();
  return isConfigured ? (
    <SafeAreaProvider>
      <ClerkForm />
    </SafeAreaProvider>
  ) : (
    <Redirect href="/(tabs)/profile" />
  );
}

function ClerkForm() {
  const insets = useSafeAreaInsets();
  const { width, height, fontScale = 1 } = useWindowDimensions();
  const compact = height < 750 || width < 360 || fontScale >= 1.5;
  const router = useRouter();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const destination = nativeReturnPath(returnTo);
  const { isSignedIn } = useMandarioAuth();
  const { startSSOFlow } = useSSO();
  const { signUp, setActive, isLoaded } = useSignUp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"google" | "email" | "code" | null>(null);
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState<"email" | "password" | "code">();
  const passwordInput = useRef<TextInput>(null);
  const busy = pending !== null;
  const title = pendingVerification ? "Verify email" : "Create account";
  const { goBack } = usePreviousPage(title);

  const handleSignUp = async () => {
    if (busy) return;
    if (!isLoaded) return setError(waitingForSignIn);
    if (!email.trim() || !password) return setError("Enter your email address and a password.");
    setPending("email");
    setError(null);
    try {
      await signUp.create({ emailAddress: email.trim(), password });
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setPassword("");
      setFocused(undefined);
      setPendingVerification(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setPending(null);
    }
  };

  const handleVerify = async () => {
    if (busy) return;
    if (!isLoaded) return setError(waitingForSignIn);
    if (!code.trim()) return setError("Enter your verification code.");
    setPending("code");
    setError(null);
    try {
      const result = await signUp.attemptEmailAddressVerification({ code: code.trim() });
      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
      } else {
        setError("Your account needs another step. Finish signing up on the Mandario website.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid verification code.");
    } finally {
      setPending(null);
    }
  };

  const continueWithGoogle = async () => {
    if (busy) return;
    if (!isLoaded) return setError(waitingForSignIn);
    setPending("google");
    setError(null);
    try {
      setError(await googleSignIn(startSSOFlow));
    } finally {
      setPending(null);
    }
  };

  if (isSignedIn) return <Redirect href={destination ?? "/(tabs)"} />;

  const PasswordIcon = visible ? EyeOff : Eye;
  const sideInset = Math.max(insets.left ?? 0, insets.right ?? 0);
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + SPACING.lg, paddingHorizontal: sideInset },
        ]}
      >
        <View testID="sign-up-folio" style={styles.page}>
          <SignInLandscape />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close sign-up"
            onPress={goBack}
            style={({ pressed }) => [styles.close, { top: insets.top + SPACING.sm }, pressed && styles.pressed]}
          >
            <X size={SPACING.xl} color={PAPER_THEME.ink} />
          </Pressable>
          <View style={[
            styles.heading,
            { paddingTop: Math.max(insets.top + HEADER_TARGET + SPACING.lg, compact ? SPACING.xxxl * 2 : SPACING.xxxl * 4) },
          ]}>
            <Image
              accessibilityLabel="Mandario"
              accessible
              source={require("../../assets/mandario-logo.png")}
              contentFit="contain"
              style={styles.logo}
            />
            <Text accessibilityRole="header" style={[styles.title, compact && styles.compactTitle]}>{title}</Text>
          </View>

          <View style={[styles.form, compact && styles.compactForm]}>
            {pendingVerification ? (
              <View style={styles.field}>
                <Text style={styles.secondary}>Enter the 6-digit code we sent to your email.</Text>
                <Text style={styles.label}>Verification code</Text>
                <TextInput
                  key="verification"
                  accessibilityLabel="Verification code"
                  style={[styles.box, styles.input, focused === "code" && styles.focus]}
                  onFocus={() => setFocused("code")}
                  onBlur={() => setFocused(undefined)}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoCorrect={false}
                  editable={!busy}
                  value={code}
                  onChangeText={setCode}
                  onSubmitEditing={handleVerify}
                />
              </View>
            ) : (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: busy, busy: pending === "google" }}
                  disabled={busy}
                  onPress={continueWithGoogle}
                  style={({ pressed }) => [styles.box, styles.google, (pressed || busy) && styles.pressed]}
                >
                  <GoogleMark />
                  <Text style={styles.buttonText}>{pending === "google" ? "Connecting…" : "Continue with Google"}</Text>
                </Pressable>
                <View style={styles.divider}>
                  <View style={styles.rule} />
                  <Text style={styles.secondary}>or</Text>
                  <View style={styles.rule} />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>Email address</Text>
                  <View style={[styles.box, focused === "email" && styles.focus]}>
                    <UserRound color={PAPER_THEME.muted} size={SPACING.xl} />
                    <TextInput
                      accessibilityLabel="Email address"
                      style={styles.input}
                      onFocus={() => setFocused("email")}
                      onBlur={() => setFocused(undefined)}
                      keyboardType="email-address"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="next"
                      onSubmitEditing={() => passwordInput.current?.focus()}
                      editable={!busy}
                      value={email}
                      onChangeText={setEmail}
                    />
                  </View>
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>Password</Text>
                  <View style={[styles.box, styles.password, focused === "password" && styles.focus]}>
                    <LockKeyhole color={PAPER_THEME.muted} size={SPACING.xl} />
                    <TextInput
                      ref={passwordInput}
                      accessibilityLabel="Password"
                      style={styles.input}
                      onFocus={() => setFocused("password")}
                      onBlur={() => setFocused(undefined)}
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect={false}
                      secureTextEntry={!visible}
                      returnKeyType="go"
                      onSubmitEditing={handleSignUp}
                      editable={!busy}
                      value={password}
                      onChangeText={setPassword}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={visible ? "Hide password" : "Show password"}
                      onPress={() => setVisible(value => !value)}
                      style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
                    >
                      <PasswordIcon color={PAPER_THEME.muted} size={SPACING.xl} />
                    </Pressable>
                  </View>
                </View>
              </>
            )}
            {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy, busy: pending === "email" || pending === "code" }}
              disabled={busy}
              style={({ pressed }) => [styles.primary, (pressed || busy) && styles.pressed]}
              onPress={pendingVerification ? handleVerify : handleSignUp}
            >
              <Text style={[styles.buttonText, styles.white]}>
                {pending === "email" ? "Sending code…" : pending === "code" ? "Verifying…" :
                  pendingVerification ? "Verify & continue" : "Continue"}
              </Text>
            </Pressable>
          </View>
          {!pendingVerification && (
            <Pressable
              accessibilityRole="link"
              disabled={busy}
              style={({ pressed }) => [styles.footer, (pressed || busy) && styles.pressed]}
              onPress={() => router.replace({ pathname: "/(auth)/sign-in", params: { returnTo: destination } })}
            >
              <Text style={styles.secondary}>
                Already have an account? <Text style={styles.link}>Sign in</Text>
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { flexGrow: 1, alignItems: "center" },
  page: { flexGrow: 1, width: "100%", maxWidth: HEADER_TARGET * 11 },
  close: {
    position: "absolute", right: SPACING.md, width: HEADER_TARGET, height: HEADER_TARGET,
    alignItems: "center", justifyContent: "center", borderRadius: RADII.pill, backgroundColor: PAPER_THEME.card,
  },
  heading: { alignItems: "center", gap: SPACING.xs, paddingHorizontal: SPACING.xxl, paddingBottom: SPACING.xxl },
  logo: { width: HEADER_TARGET * 3, height: SPACING.xxxl },
  title: { textAlign: "center", fontFamily: FONTS.serif, fontSize: 48, color: PAPER_THEME.ink },
  compactTitle: { fontSize: 38 },
  form: { paddingHorizontal: SPACING.xxl, gap: SPACING.lg },
  compactForm: { paddingHorizontal: SPACING.lg, gap: SPACING.md },
  field: { gap: SPACING.sm },
  label: { fontFamily: FONTS.outfitMedium, fontSize: 16, color: PAPER_THEME.ink },
  box: {
    flexDirection: "row", alignItems: "center", gap: SPACING.md, backgroundColor: PAPER_THEME.cardSolid,
    borderWidth: 1, borderColor: PAPER_THEME.borderStrong, borderRadius: RADII.md, paddingHorizontal: SPACING.lg,
  },
  focus: { borderColor: PAPER_THEME.vermilion[500] },
  input: {
    flexGrow: 1, flexShrink: 1, minWidth: 0, minHeight: HEADER_TARGET, paddingVertical: SPACING.md,
    fontFamily: FONTS.outfit, fontSize: 16, color: PAPER_THEME.ink,
  },
  password: { paddingRight: SPACING.xs },
  icon: { width: HEADER_TARGET, height: HEADER_TARGET, justifyContent: "center", alignItems: "center" },
  error: { fontFamily: FONTS.outfitMedium, fontSize: 16, color: PAPER_THEME.vermilion[700] },
  google: { justifyContent: "center", minHeight: HEADER_TARGET, paddingVertical: SPACING.md },
  divider: { flexDirection: "row", alignItems: "center", gap: SPACING.lg },
  rule: { flex: 1, height: 1, backgroundColor: PAPER_THEME.borderStrong },
  primary: {
    backgroundColor: PAPER_THEME.vermilion[600], borderRadius: RADII.md, marginTop: SPACING.sm,
    minHeight: HEADER_TARGET, padding: SPACING.lg, alignItems: "center", justifyContent: "center",
  },
  buttonText: { flexShrink: 1, textAlign: "center", fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.ink },
  white: { color: PAPER_THEME.cardSolid },
  secondary: { textAlign: "center", fontFamily: FONTS.outfit, fontSize: 16, color: PAPER_THEME.muted },
  link: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.vermilion[600] },
  footer: {
    marginTop: "auto", paddingHorizontal: SPACING.xxl, paddingVertical: SPACING.lg,
    minHeight: HEADER_TARGET, alignItems: "center", justifyContent: "center",
  },
  pressed: { opacity: 0.65 },
});
