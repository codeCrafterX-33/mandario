import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { PAPER_THEME, SPACING } from "@/theme/tokens";

export function SignInLandscape() {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.landscape}
    >
      <Image
        source={require("../../assets/exam-intro-landscape-native.png")}
        style={StyleSheet.absoluteFill}
        contentPosition="top"
      />
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="mist" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="32%" stopColor={PAPER_THEME.bg} stopOpacity={0} />
            <Stop offset="98%" stopColor={PAPER_THEME.bg} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#mist)" />
      </Svg>
    </View>
  );
}

// Google's four-color G uses its own brand colors.
export function GoogleMark() {
  return (
    <Svg width={SPACING.xl} height={SPACING.xl} viewBox="0 0 24 24" accessible={false}>
      <Path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.76h3.57c2.08-1.92 3.28-4.74 3.28-8.08z"
      />
      <Path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.67l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <Path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93z"
      />
      <Path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  landscape: { position: "absolute", top: 0, width: "100%", aspectRatio: 16 / 9 },
});
