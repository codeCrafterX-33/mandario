import { memo } from "react";
import { Image } from "expo-image";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

const painting = require("../../assets/learn-study-painting.webp");

// The center of the landscape is empty parchment. Frame a painted margin on
// narrow displays, and fade the fixed image into each web page's paper color.
export const StudyPainting = memo(function StudyPainting({ page }: { page: "learn" | "vocabulary" }) {
  const { width, height } = useWindowDimensions();
  const learn = page === "learn";
  const paper = learn ? "#f7f1e3" : "#faf7f2";
  const artHeight = Math.min(height, width * (learn ? 1.65 : 1.3));
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.art, { height: artHeight }]}>
      <Image source={painting} style={StyleSheet.absoluteFill} contentFit="cover"
        contentPosition={{ left: learn ? "0%" : "15%", top: "0%" }} />
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="paper" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={paper} stopOpacity={0.22} />
            <Stop offset="18%" stopColor={paper} stopOpacity={learn ? 0.46 : 0.44} />
            <Stop offset="62%" stopColor={paper} stopOpacity={learn ? 0.55 : 0.72} />
            <Stop offset="98%" stopColor={paper} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#paper)" />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  art: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" },
});
