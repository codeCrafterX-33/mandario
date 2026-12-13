import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, Pattern, Rect } from "react-native-svg";
import { LITHO_THEME } from "@/theme/tokens";

/**
 * Reproduces the subtle 14px CSS dot-grain backdrop from components/home/litho.css
 */
export function LithoGrainBackdrop() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id="litho-dots"
            width="14"
            height="14"
            patternUnits="userSpaceOnUse"
          >
            <Circle cx="2" cy="2" r="0.9" fill={LITHO_THEME.dot} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={LITHO_THEME.bg} />
        <Rect width="100%" height="100%" fill="url(#litho-dots)" />
      </Svg>
    </View>
  );
}
