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
import { useSignIn, useSSO } from "@clerk/clerk-expo";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { nativeReturnPath } from "@/auth/nativeReturnPath";
import { Image } from "expo-image";
import { Eye, EyeOff, LockKeyhole, UserRound, X } from "lucide-react-native";
import { GoogleMark, SignInLandscape } from "@/auth/SignInArt";
import { usePreviousPage } from "@/components/usePreviousPage";
import { FONTS, HEADER_TARGET, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default function SignInScreen() {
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
  const [verification, setVerification] = useState<
    "first" | "email_code" | "phone_code" | "totp" | "backup_code"
  >();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"signIn" | "code" | null>(null);
  const busy = startingGoogle || pending !== null;
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState<"email" | "password" | "code">();
  const passwordInput = useRef<TextInput>(null);
  const { goBack } = usePreviousPage("Sign in");
  const { height } = useWindowDimensions();

  const handleSignIn = async () => {
    if (busy) return;
    if (!isLoaded) return setError(waitingForSignIn);
    if (!verification && (!email.trim() || !password))
      return setError("Enter your email or username and your password.");
    if (verification && !code.trim()) return setError("Enter your verification code.");
    setPending("signIn");
    setError(null);
    try {
      const attempt =
        !challenge.current || !verification
          ? await signIn.create({ strategy: "password", identifier: email.trim(), password })
          : verification === "first"
            ? await challenge.current.attemptFirstFactor({ strategy: "email_code", code: code.trim() })
            : await challenge.current.attemptSecondFactor({ strategy: verification, code: code.trim() });
      if (attempt.status === "complete") {
        await setActive({ session: attempt.createdSessionId });
      } else if (["needs_second_factor", "needs_client_trust"].includes(attempt.status ?? "")) {
        const factors = attempt.supportedSecondFactors ?? [];
        const factor =
          factors.find((item) => item.strategy === "totp") ??
          factors.find((item) => item.strategy === "phone_code") ??
          factors.find((item) => item.strategy === "email_code") ??
          factors.find((item) => item.strategy === "backup_code");
        if (!factor) {
          setError("Use the website to complete verification for this account.");
          return;
        }
        challenge.current =
          factor.strategy === "email_code"
            ? await attempt.prepareSecondFactor({
                strategy: "email_code",
                emailAddressId: factor.emailAddressId,
              })
            : factor.strategy === "phone_code"
              ? await attempt.prepareSecondFactor({
                  strategy: "phone_code",
                  phoneNumberId: factor.phoneNumberId,
                })
              : attempt;
        setCode("");
        setPassword("");
        setVerification(factor.strategy);
      } else {
        setError("Sign-in needs another step. Try signing in on the website.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in. Try again.");
    } finally {
      setPending(null);
    }
  };

  const sendEmailCode = async () => {
    if (busy) return;
    if (!isLoaded) return setError(waitingForSignIn);
    if (!email.trim()) return setError("Enter your email address first.");
    setPending("code");
    setError(null);
    try {
      challenge.current = await signIn.create({ strategy: "email_code", identifier: email.trim() });
      setPassword("");
      setVerification("first");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t send a code. Try again.");
    } finally {
      setPending(null);
    }
  };

  const continueWithGoogle = async () => {
    if (busy) return;
    if (!isLoaded) return setError(waitingForSignIn);
    setStartingGoogle(true);
    setError(null);
    try {
      setError(await googleSignIn(startSSOFlow));
    } finally {
      setStartingGoogle(false);
    }
  };

  if (isSignedIn) return <Redirect href={destination ?? "/(tabs)"} />;

  const codeLabel =
    verification === "totp"
      ? "Authenticator code"
      : verification === "backup_code"
        ? "Backup code"
        : verification === "phone_code"
          ? "Text message code"
          : "Email verification code";
  const PasswordIcon = visible ? EyeOff : Eye;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.lg }]}
      >
        <View style={styles.page}>
          <SignInLandscape />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close sign-in"
            onPress={goBack}
            style={({ pressed }) => [
              styles.close,
              { top: insets.top + SPACING.sm },
              pressed && styles.pressed,
            ]}
          >
            <X size={SPACING.xl} color={PAPER_THEME.ink} />
          </Pressable>
          <View
            style={[
              styles.heading,
              {
                paddingTop: Math.max(
                  insets.top + HEADER_TARGET + SPACING.lg,
                  height < 750 ? SPACING.xxxl * 2 : SPACING.xxxl * 4,
                ),
              },
            ]}
          >
            <Image
              accessibilityLabel="Mandario"
              accessible
              source={require("../../assets/mandario-logo.png")}
              contentFit="contain"
              style={styles.logo}
            />
            <Text accessibilityRole="header" style={styles.title}>
              {verification ? "Verify sign-in" : "Sign in"}
            </Text>
          </View>
          <View style={styles.form}>
            {verification ? (
              <View style={styles.field}>
                <Text style={styles.label}>{codeLabel}</Text>
                <TextInput
                  key={verification}
                  accessibilityLabel={codeLabel}
                  style={[styles.box, styles.input, focused === "code" && styles.focus]}
                  onFocus={() => setFocused("code")}
                  onBlur={() => setFocused(undefined)}
                  keyboardType={verification === "backup_code" ? "default" : "number-pad"}
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="oneTimeCode"
                  value={code}
                  onChangeText={setCode}
                  onSubmitEditing={handleSignIn}
                />
              </View>
            ) : (
              <>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={continueWithGoogle}
                  style={({ pressed }) => [styles.box, styles.google, (pressed || busy) && styles.pressed]}
                >
                  <GoogleMark />
                  <Text style={styles.buttonText}>
                    {startingGoogle ? "Connecting…" : "Continue with Google"}
                  </Text>
                </Pressable>
                <View style={styles.divider}>
                  <View style={styles.rule} />
                  <Text style={styles.secondary}>or</Text>
                  <View style={styles.rule} />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>Email or username</Text>
                  <View style={[styles.box, focused === "email" && styles.focus]}>
                    <UserRound color={PAPER_THEME.muted} size={SPACING.xl} />
                    <TextInput
                      style={styles.input}
                      accessibilityLabel="Email or username"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      returnKeyType="next"
                      onSubmitEditing={() => passwordInput.current?.focus()}
                      onFocus={() => setFocused("email")}
                      onBlur={() => setFocused(undefined)}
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
                      style={styles.input}
                      accessibilityLabel="Password"
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect={false}
                      secureTextEntry={!visible}
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setFocused("password")}
                      onBlur={() => setFocused(undefined)}
                      returnKeyType="go"
                      onSubmitEditing={handleSignIn}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={visible ? "Hide password" : "Show password"}
                      onPress={() => setVisible((value) => !value)}
                      style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
                    >
                      <PasswordIcon color={PAPER_THEME.muted} size={SPACING.xl} />
                    </Pressable>
                  </View>
                </View>
              </>
            )}
            {error ? (
              <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
                {error}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={handleSignIn}
              disabled={busy}
              style={({ pressed }) => [styles.primary, (pressed || busy) && styles.pressed]}
            >
              <Text style={[styles.buttonText, styles.white]}>
                {pending === "signIn" ? "Signing in…" : verification ? "Verify & sign in" : "Sign in"}
              </Text>
            </Pressable>
            {!verification && (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={sendEmailCode}
                style={({ pressed }) => [styles.action, (pressed || busy) && styles.pressed]}
              >
                <Text style={styles.label}>
                  {pending === "code" ? "Sending code…" : "Email me a sign-in code"}
                </Text>
              </Pressable>
            )}
          </View>
          <Pressable
            accessibilityRole="link"
            disabled={busy}
            style={({ pressed }) => [styles.action, styles.footer, pressed && styles.pressed]}
            onPress={() => router.replace({ pathname: "/(auth)/sign-up", params: { returnTo: destination } })}
          >
            <Text style={styles.secondary}>
              New to Mandario? <Text style={styles.link}>Create an account</Text>
            </Text>
          </Pressable>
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
    position: "absolute",
    right: SPACING.md,
    width: HEADER_TARGET,
    height: HEADER_TARGET,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: RADII.pill,
    backgroundColor: PAPER_THEME.card,
  },
  heading: {
    alignItems: "center",
    gap: SPACING.xs,
    paddingHorizontal: SPACING.xxl,
    paddingBottom: SPACING.xxl,
  },
  logo: { width: HEADER_TARGET * 3, height: SPACING.xxxl },
  title: { textAlign: "center", fontFamily: FONTS.serif, fontSize: 48, color: PAPER_THEME.ink },
  form: { paddingHorizontal: SPACING.xxl, gap: SPACING.lg },
  field: { gap: SPACING.sm },
  label: { fontFamily: FONTS.outfitMedium, fontSize: 15, color: PAPER_THEME.ink },
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    backgroundColor: PAPER_THEME.cardSolid,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.lg,
  },
  focus: { borderColor: PAPER_THEME.vermilion[500] },
  input: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: HEADER_TARGET,
    paddingVertical: SPACING.md,
    fontFamily: FONTS.outfit,
    fontSize: 16,
    color: PAPER_THEME.ink,
  },
  password: { paddingRight: SPACING.xs },
  icon: { width: HEADER_TARGET, height: HEADER_TARGET, justifyContent: "center", alignItems: "center" },
  error: { fontFamily: FONTS.outfitMedium, fontSize: 14, color: PAPER_THEME.vermilion[600] },
  google: { justifyContent: "center", minHeight: HEADER_TARGET, paddingVertical: SPACING.md },
  divider: { flexDirection: "row", alignItems: "center", gap: SPACING.lg },
  rule: { flex: 1, height: 1, backgroundColor: PAPER_THEME.borderStrong },
  primary: {
    backgroundColor: PAPER_THEME.vermilion[500],
    borderRadius: RADII.md,
    marginTop: SPACING.sm,
    minHeight: HEADER_TARGET,
    padding: SPACING.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    flexShrink: 1,
    textAlign: "center",
    fontFamily: FONTS.outfitSemiBold,
    fontSize: 16,
    color: PAPER_THEME.ink,
  },
  white: { color: PAPER_THEME.cardSolid },
  action: { minHeight: HEADER_TARGET, alignItems: "center", justifyContent: "center" },
  secondary: { textAlign: "center", fontFamily: FONTS.outfit, fontSize: 15, color: PAPER_THEME.muted },
  link: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.vermilion[600] },
  footer: { marginTop: "auto", paddingHorizontal: SPACING.xxl, paddingVertical: SPACING.lg },
  pressed: { opacity: 0.65 },
});
