import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { NOVU_THEME, PAPER_THEME } from "@/theme/tokens";

const studyPrint = require("../../assets/learn-study-painting.webp");

// Fill the outside of the header (including its top inset), never the row
// inside it. The top of the print frames the clock and leaves the title clear.
export function HeaderPainting({ paper = "paper", quiet = false }: { paper?: "paper" | "novu"; quiet?: boolean }) {
  const background = paper === "novu" ? NOVU_THEME.bg : PAPER_THEME.bg;
  return (
    <View testID="studio-header-painting" pointerEvents="none" accessible={false}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Image source={studyPrint} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" />
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="headerPaper" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={background} stopOpacity={quiet ? 0.58 : 0.5} />
            <Stop offset={quiet ? "20%" : "30%"} stopColor={background} stopOpacity={quiet ? 0.85 : 0.5} />
            <Stop offset="65%" stopColor={background} stopOpacity={quiet ? 0.9 : 0.72} />
            <Stop offset="100%" stopColor={background} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#headerPaper)" />
      </Svg>
    </View>
  );
}
