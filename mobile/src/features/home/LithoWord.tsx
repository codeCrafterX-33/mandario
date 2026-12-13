import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Text as SvgText } from "react-native-svg";
import { FONTS, LITHO_THEME } from "@/theme/tokens";

// Native Text lays out the word; the matching SVG face gives outlined words
// an actually transparent middle, including when particles pass behind them.
export function LithoWord({ label, size, outline = false }: {
  label: string; size: number; outline?: boolean;
}) {
  const height = Math.ceil(size * 1.15);
  return (
    <View style={{ alignSelf: "center", flexShrink: 0 }}>
      <Text numberOfLines={1} allowFontScaling={false} style={{
        fontFamily: FONTS.archivoBlack, fontSize: size, lineHeight: height,
        includeFontPadding: false, color: outline ? "transparent" : LITHO_THEME.text,
      }}>{label}</Text>
      {outline && (
        <Svg style={StyleSheet.absoluteFill} height={height} width="100%" accessible={false}>
          <SvgText x="50%" y={height * 0.80} textAnchor="middle" fontFamily={FONTS.archivoBlack}
            fontSize={size * 0.975} fill="none" stroke={LITHO_THEME.text} strokeWidth={size > 28 ? 1.15 : 0.88}>
            {label}
          </SvgText>
        </Svg>
      )}
    </View>
  );
}
